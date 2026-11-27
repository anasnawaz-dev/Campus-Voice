import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { loadDemoState, saveDemoState } from '../lib/demoStore';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_SIZE_BYTES } from '../constants/issues';

function sanitizeSearchTerm(term) {
  return term.replace(/[%_,()]/g, ' ').trim();
}

function hydrateDemoIssues(state, currentUserId, isAdmin) {
  return state.issues.map((issue) => {
    const author = state.users.find((u) => u.id === issue.user_id);
    const isOwner = issue.user_id === currentUserId;
    const hideIdentity = issue.is_anonymous && !isOwner && !isAdmin;
    const upvotes = state.upvotes.filter((u) => u.issue_id === issue.id);
    const comments = state.comments.filter((c) => c.issue_id === issue.id);

    return {
      ...issue,
      user_id: hideIdentity ? null : issue.user_id,
      is_owner: isOwner,
      author_name: hideIdentity ? 'Anonymous Student' : author?.full_name || 'Student',
      author_email: isAdmin ? author?.email || null : null,
      upvote_count: upvotes.length,
      comment_count: comments.length,
      has_upvoted: upvotes.some((u) => u.user_id === currentUserId),
    };
  });
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadIssueImage(file, userId) {
  if (!file) return null;

  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, WebP, or GIF image.');
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error('Image size must be 5 MB or less.');
  }

  if (!isSupabaseConfigured) {
    return fileToDataUrl(file);
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const filePath = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('issue-images')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('issue-images').getPublicUrl(filePath);
  return data.publicUrl;
}

export async function fetchIssues({ search = '', category = 'All', status = 'All', sort = 'latest', userId, isAdmin = false } = {}) {
  if (!isSupabaseConfigured) {
    const state = loadDemoState();
    let list = hydrateDemoIssues(state, userId, isAdmin);

    if (category && category !== 'All') {
      list = list.filter((i) => i.category === category);
    }
    if (status && status !== 'All') {
      list = list.filter((i) => i.status === status);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q)
      );
    }

    if (sort === 'most_upvoted') {
      list.sort(
        (a, b) =>
          b.upvote_count - a.upvote_count ||
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    } else {
      list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }

    return list;
  }

  let query = supabase.from('issues_feed').select('*');

  if (category && category !== 'All') {
    query = query.eq('category', category);
  }
  if (status && status !== 'All') {
    query = query.eq('status', status);
  }
  if (search.trim()) {
    const clean = sanitizeSearchTerm(search);
    if (clean) {
      query = query.or(`title.ilike.%${clean}%,description.ilike.%${clean}%`);
    }
  }

  if (sort === 'most_upvoted') {
    query = query.order('upvote_count', { ascending: false }).order('created_at', { ascending: false });
  } else {
    query = query.order('created_at', { ascending: false });
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function fetchMyIssues({ status = 'All', userId, isAdmin = false } = {}) {
  if (!isSupabaseConfigured) {
    const state = loadDemoState();
    let list = hydrateDemoIssues(state, userId, isAdmin).filter((i) => i.is_owner);
    if (status && status !== 'All') {
      list = list.filter((i) => i.status === status);
    }
    list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return list;
  }

  let query = supabase
    .from('issues_feed')
    .select('*')
    .eq('is_owner', true)
    .order('created_at', { ascending: false });

  if (status && status !== 'All') {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function fetchIssueById(issueId, { userId, isAdmin = false } = {}) {
  if (!isSupabaseConfigured) {
    const state = loadDemoState();
    const list = hydrateDemoIssues(state, userId, isAdmin);
    const found = list.find((i) => i.id === issueId);
    if (!found) throw new Error('Issue not found');
    return found;
  }

  const { data, error } = await supabase
    .from('issues_feed')
    .select('*')
    .eq('id', issueId)
    .single();

  if (error) throw error;
  return data;
}

export async function createIssue({ title, description, category, isAnonymous, imageFile, userId }) {
  const imageUrl = imageFile ? await uploadIssueImage(imageFile, userId) : null;

  if (!isSupabaseConfigured) {
    const state = loadDemoState();
    const now = new Date().toISOString();
    const newIssue = {
      id: `issue-${Date.now()}`,
      user_id: userId,
      title: title.trim(),
      description: description.trim(),
      category,
      status: 'Submitted',
      image_url: imageUrl,
      is_anonymous: Boolean(isAnonymous),
      admin_note: null,
      created_at: now,
      updated_at: now,
    };
    state.issues.unshift(newIssue);
    saveDemoState(state);
    return newIssue;
  }

  const { data, error } = await supabase
    .from('issues')
    .insert({
      user_id: userId,
      title: title.trim(),
      description: description.trim(),
      category,
      is_anonymous: Boolean(isAnonymous),
      image_url: imageUrl,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function toggleUpvote({ issueId, currentlyUpvoted, userId }) {
  if (!isSupabaseConfigured) {
    const state = loadDemoState();
    if (currentlyUpvoted) {
      state.upvotes = state.upvotes.filter(
        (u) => !(u.issue_id === issueId && u.user_id === userId)
      );
    } else if (!state.upvotes.some((u) => u.issue_id === issueId && u.user_id === userId)) {
      state.upvotes.push({ issue_id: issueId, user_id: userId });
    }
    saveDemoState(state);
    return !currentlyUpvoted;
  }

  if (currentlyUpvoted) {
    const { error } = await supabase
      .from('issue_upvotes')
      .delete()
      .eq('issue_id', issueId)
      .eq('user_id', userId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase.from('issue_upvotes').insert({
    issue_id: issueId,
    user_id: userId,
  });

  if (error && error.code !== '23505') throw error;
  return true;
}

export async function fetchComments(issueId, { userId, isAdmin = false } = {}) {
  if (!isSupabaseConfigured) {
    const state = loadDemoState();
    const issue = state.issues.find((i) => i.id === issueId);
    return state.comments
      .filter((c) => c.issue_id === issueId)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      .map((c) => {
        const author = state.users.find((u) => u.id === c.user_id);
        const isAnonAuthor =
          Boolean(issue?.is_anonymous) &&
          c.user_id === issue.user_id &&
          c.user_id !== userId &&
          !isAdmin;

        return {
          ...c,
          is_owner: c.user_id === userId,
          author_name: c.is_official
            ? author?.full_name || 'Campus Admin'
            : isAnonAuthor
            ? 'Anonymous Author'
            : author?.full_name || 'Student',
        };
      });
  }

  const { data, error } = await supabase
    .from('issue_comments_feed')
    .select('*')
    .eq('issue_id', issueId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function addComment({ issueId, content, userId, isAdmin = false }) {
  if (!isSupabaseConfigured) {
    const state = loadDemoState();
    const newComment = {
      id: `comment-${Date.now()}`,
      issue_id: issueId,
      user_id: userId,
      content: content.trim(),
      is_official: Boolean(isAdmin),
      created_at: new Date().toISOString(),
    };
    state.comments.push(newComment);
    saveDemoState(state);
    return newComment;
  }

  const { data, error } = await supabase
    .from('issue_comments')
    .insert({
      issue_id: issueId,
      user_id: userId,
      content: content.trim(),
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateIssueStatus({ issueId, status, adminNote }) {
  if (!isSupabaseConfigured) {
    const state = loadDemoState();
    const idx = state.issues.findIndex((i) => i.id === issueId);
    if (idx === -1) throw new Error('Issue not found');
    state.issues[idx] = {
      ...state.issues[idx],
      status,
      admin_note: adminNote !== undefined ? (adminNote.trim() || null) : state.issues[idx].admin_note,
      updated_at: new Date().toISOString(),
    };
    saveDemoState(state);
    return state.issues[idx];
  }

  const payload = { status };
  if (adminNote !== undefined) {
    payload.admin_note = adminNote.trim() || null;
  }

  const { data, error } = await supabase
    .from('issues')
    .update(payload)
    .eq('id', issueId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteIssue(issueId) {
  if (!isSupabaseConfigured) {
    const state = loadDemoState();
    state.issues = state.issues.filter((i) => i.id !== issueId);
    state.upvotes = state.upvotes.filter((u) => u.issue_id !== issueId);
    state.comments = state.comments.filter((c) => c.issue_id !== issueId);
    saveDemoState(state);
    return true;
  }

  const { error } = await supabase.from('issues').delete().eq('id', issueId);
  if (error) throw error;
  return true;
}

export function computeIssueStats(issues) {
  const total = issues.length;
  const resolved = issues.filter((i) => i.status === 'Resolved').length;
  const pending = total - resolved;
  const submitted = issues.filter((i) => i.status === 'Submitted').length;
  const underReview = issues.filter((i) => i.status === 'Under Review').length;
  const inProgress = issues.filter((i) => i.status === 'In Progress').length;
  const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

  const byCategory = issues.reduce((acc, issue) => {
    acc[issue.category] = (acc[issue.category] || 0) + 1;
    return acc;
  }, {});

  return {
    total,
    pending,
    resolved,
    submitted,
    underReview,
    inProgress,
    resolutionRate,
    byCategory,
  };
}
