-- ============================================================================
-- CampusVoice Database Schema, Views, Triggers, RLS Policies & Storage Setup
-- Run this entire script in the Supabase SQL Editor (Project > SQL Editor).
-- ============================================================================

-- 1. PROFILES TABLE (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL DEFAULT 'Student',
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Helper function to check admin role without RLS recursion
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Profiles RLS Policies
DROP POLICY IF EXISTS "Users can view own profile or admins view all" ON public.profiles;
CREATE POLICY "Users can view own profile or admins view all"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Users can update own full_name" ON public.profiles;
CREATE POLICY "Users can update own full_name"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = (SELECT role FROM public.profiles WHERE id = auth.uid()));

-- Auto-create profile when a new user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1)),
    'student'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();


-- 2. ISSUES TABLE
CREATE TABLE IF NOT EXISTS public.issues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 5 AND 150),
  description text NOT NULL CHECK (char_length(trim(description)) BETWEEN 10 AND 3000),
  category text NOT NULL CHECK (
    category IN (
      'Hostel',
      'Mess',
      'Library',
      'WiFi/Internet',
      'Classroom',
      'Faculty',
      'Transport',
      'Sports',
      'Other'
    )
  ),
  status text NOT NULL DEFAULT 'Submitted' CHECK (
    status IN ('Submitted', 'Under Review', 'In Progress', 'Resolved')
  ),
  image_url text,
  is_anonymous boolean NOT NULL DEFAULT false,
  admin_note text,
  upvote_count integer NOT NULL DEFAULT 0 CHECK (upvote_count >= 0),
  comment_count integer NOT NULL DEFAULT 0 CHECK (comment_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_issues_created_at ON public.issues (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_issues_upvote_count ON public.issues (upvote_count DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_issues_category ON public.issues (category);
CREATE INDEX IF NOT EXISTS idx_issues_status ON public.issues (status);
CREATE INDEX IF NOT EXISTS idx_issues_user_id ON public.issues (user_id);

ALTER TABLE public.issues ENABLE ROW LEVEL SECURITY;

-- Issues RLS Policies
-- Raw table SELECT is restricted to owner or admin so anonymous authors' user_id cannot be scraped;
-- all authenticated users read the campus feed via the sanitized public.issues_feed view.
DROP POLICY IF EXISTS "Owners and admins can select raw issues" ON public.issues;
CREATE POLICY "Owners and admins can select raw issues"
  ON public.issues FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Authenticated users can insert own issues" ON public.issues;
CREATE POLICY "Authenticated users can insert own issues"
  ON public.issues FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Admins can update any issue" ON public.issues;
CREATE POLICY "Admins can update any issue"
  ON public.issues FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Owners can delete own submitted issues or admins delete any" ON public.issues;
CREATE POLICY "Owners can delete own submitted issues or admins delete any"
  ON public.issues FOR DELETE
  TO authenticated
  USING ((user_id = auth.uid() AND status = 'Submitted') OR public.is_admin());

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_issues_updated_at ON public.issues;
CREATE TRIGGER trg_issues_updated_at
  BEFORE UPDATE ON public.issues
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();


-- 3. ISSUE UPVOTES ("Me too" - strictly one vote per user per issue)
CREATE TABLE IF NOT EXISTS public.issue_upvotes (
  issue_id uuid NOT NULL REFERENCES public.issues(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (issue_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_issue_upvotes_user_id ON public.issue_upvotes (user_id);

ALTER TABLE public.issue_upvotes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can view upvotes" ON public.issue_upvotes;
CREATE POLICY "Authenticated users can view upvotes"
  ON public.issue_upvotes FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Authenticated users can insert own upvote" ON public.issue_upvotes;
CREATE POLICY "Authenticated users can insert own upvote"
  ON public.issue_upvotes FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Authenticated users can delete own upvote" ON public.issue_upvotes;
CREATE POLICY "Authenticated users can delete own upvote"
  ON public.issue_upvotes FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.sync_upvote_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.issues
    SET upvote_count = upvote_count + 1
    WHERE id = NEW.issue_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.issues
    SET upvote_count = GREATEST(upvote_count - 1, 0)
    WHERE id = OLD.issue_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_upvote_count ON public.issue_upvotes;
CREATE TRIGGER trg_sync_upvote_count
  AFTER INSERT OR DELETE ON public.issue_upvotes
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_upvote_count();


-- 4. ISSUE COMMENTS
CREATE TABLE IF NOT EXISTS public.issue_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  issue_id uuid NOT NULL REFERENCES public.issues(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(trim(content)) BETWEEN 1 AND 1500),
  is_official boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_issue_comments_issue_id ON public.issue_comments (issue_id, created_at ASC);

ALTER TABLE public.issue_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can insert own comments" ON public.issue_comments;
CREATE POLICY "Authenticated users can insert own comments"
  ON public.issue_comments FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Owners and admins can select raw comments" ON public.issue_comments;
CREATE POLICY "Owners and admins can select raw comments"
  ON public.issue_comments FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Owners and admins can delete comments" ON public.issue_comments;
CREATE POLICY "Owners and admins can delete comments"
  ON public.issue_comments FOR DELETE
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

-- Server-side enforcement of official admin badge on comments
CREATE OR REPLACE FUNCTION public.enforce_comment_official()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.is_official = public.is_admin();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_comment_official ON public.issue_comments;
CREATE TRIGGER trg_enforce_comment_official
  BEFORE INSERT ON public.issue_comments
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_comment_official();

CREATE OR REPLACE FUNCTION public.sync_comment_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.issues
    SET comment_count = comment_count + 1
    WHERE id = NEW.issue_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.issues
    SET comment_count = GREATEST(comment_count - 1, 0)
    WHERE id = OLD.issue_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_comment_count ON public.issue_comments;
CREATE TRIGGER trg_sync_comment_count
  AFTER INSERT OR DELETE ON public.issue_comments
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_comment_count();


-- 5. ANONYMITY-SAFE PUBLIC VIEWS
-- These views mask author identity for anonymous issues from non-owner students.
CREATE OR REPLACE VIEW public.issues_feed AS
SELECT
  i.id,
  CASE
    WHEN i.is_anonymous AND i.user_id <> auth.uid() AND NOT public.is_admin() THEN NULL
    ELSE i.user_id
  END AS user_id,
  (i.user_id = auth.uid()) AS is_owner,
  CASE
    WHEN i.is_anonymous AND i.user_id <> auth.uid() AND NOT public.is_admin() THEN 'Anonymous Student'
    ELSE COALESCE(p.full_name, 'Student')
  END AS author_name,
  CASE
    WHEN public.is_admin() THEN p.email
    ELSE NULL
  END AS author_email,
  i.title,
  i.description,
  i.category,
  i.status,
  i.image_url,
  i.is_anonymous,
  i.admin_note,
  i.upvote_count,
  i.comment_count,
  EXISTS (
    SELECT 1
    FROM public.issue_upvotes u
    WHERE u.issue_id = i.id AND u.user_id = auth.uid()
  ) AS has_upvoted,
  i.created_at,
  i.updated_at
FROM public.issues i
LEFT JOIN public.profiles p ON p.id = i.user_id;

GRANT SELECT ON public.issues_feed TO authenticated;

CREATE OR REPLACE VIEW public.issue_comments_feed AS
SELECT
  c.id,
  c.issue_id,
  CASE
    WHEN i.is_anonymous AND c.user_id = i.user_id AND c.user_id <> auth.uid() AND NOT public.is_admin() THEN NULL
    ELSE c.user_id
  END AS user_id,
  (c.user_id = auth.uid()) AS is_owner,
  CASE
    WHEN c.is_official THEN COALESCE(p.full_name, 'Campus Admin')
    WHEN i.is_anonymous AND c.user_id = i.user_id AND c.user_id <> auth.uid() AND NOT public.is_admin() THEN 'Anonymous Author'
    ELSE COALESCE(p.full_name, 'Student')
  END AS author_name,
  c.content,
  c.is_official,
  c.created_at
FROM public.issue_comments c
JOIN public.issues i ON i.id = c.issue_id
LEFT JOIN public.profiles p ON p.id = c.user_id;

GRANT SELECT ON public.issue_comments_feed TO authenticated;


-- 6. SUPABASE STORAGE BUCKET & POLICIES FOR ISSUE IMAGES
INSERT INTO storage.buckets (id, name, public)
VALUES ('issue-images', 'issue-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read access for issue images" ON storage.objects;
CREATE POLICY "Public read access for issue images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'issue-images');

DROP POLICY IF EXISTS "Authenticated users can upload issue images to own folder" ON storage.objects;
CREATE POLICY "Authenticated users can upload issue images to own folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'issue-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can delete own issue images or admins delete any" ON storage.objects;
CREATE POLICY "Users can delete own issue images or admins delete any"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'issue-images'
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin())
  );


-- 7. PROMOTE A USER TO ADMIN (run manually after signing up your admin account)
-- UPDATE public.profiles SET role = 'admin' WHERE email = 'admin@yourcollege.edu';
