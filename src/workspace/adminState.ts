import type {
  RemoteAccount,
  RemoteForumBoard,
  RemoteForumComment,
  RemoteForumPost,
  RemoteForumPostDetail,
  RemoteGroup,
  RemoteGroupMessage,
} from './types'

/** 精准局部更新：只替换变更的那条账号，不触发无关状态重置。 */
export function patchAccountInList(
  accounts: RemoteAccount[],
  updated: RemoteAccount,
): RemoteAccount[] {
  return accounts.map(item => (item.id === updated.id ? updated : item))
}

/** 精准局部移除：删除指定账号名条目。 */
export function removeAccountFromList(
  accounts: RemoteAccount[],
  username: string,
): RemoteAccount[] {
  const lower = username.toLowerCase()
  return accounts.filter(item => item.username.toLowerCase() !== lower)
}

/** 精准局部移除群聊，并在当前选中项被删时返回 null。 */
export function removeGroupSelection(
  groups: RemoteGroup[],
  selectedGroupId: string | null,
  deletedGroupId: string,
): { groups: RemoteGroup[]; selectedGroupId: string | null } {
  const nextGroups = groups.filter(item => item.id !== deletedGroupId)
  const nextSelected = selectedGroupId === deletedGroupId ? null : selectedGroupId
  return { groups: nextGroups, selectedGroupId: nextSelected }
}

/** 精准局部追加群聊消息并同步对应群的消息计数。 */
export function appendGroupMessage(
  groups: RemoteGroup[],
  messages: RemoteGroupMessage[],
  msg: RemoteGroupMessage,
): { groups: RemoteGroup[]; messages: RemoteGroupMessage[] } {
  const nextGroups = groups.map(item =>
    item.id === msg.groupId ? { ...item, messageCount: item.messageCount + 1 } : item,
  )
  return { groups: nextGroups, messages: [...messages, msg] }
}

/** 精准局部移除板块及其名下帖子。 */
export function removeBoardAndPosts(
  boards: RemoteForumBoard[],
  posts: RemoteForumPost[],
  boardId: string,
): { boards: RemoteForumBoard[]; posts: RemoteForumPost[] } {
  return {
    boards: boards.filter(b => b.id !== boardId),
    posts: posts.filter(p => p.boardId !== boardId),
  }
}

/** 精准局部向帖子详情插入一条评论或楼中楼回复。 */
export function appendCommentToDetail(
  detail: RemoteForumPostDetail | null,
  comment: RemoteForumComment,
): RemoteForumPostDetail | null {
  if (!detail || detail.post.id !== comment.postId) return detail
  const nextPost = { ...detail.post, commentCount: detail.post.commentCount + 1 }
  if (!comment.parentCommentId) {
    return { post: nextPost, comments: [...detail.comments, { ...comment, replies: [] }] }
  }
  const nextComments = detail.comments.map(top => {
    if (top.id !== comment.parentCommentId) return top
    return { ...top, replies: [...(top.replies ?? []), comment] }
  })
  return { post: nextPost, comments: nextComments }
}

/** 精准局部从帖子详情中移除一条评论或楼中楼回复。 */
export function removeCommentFromDetail(
  detail: RemoteForumPostDetail | null,
  commentId: string,
): RemoteForumPostDetail | null {
  if (!detail) return null
  let removed = 0
  const nextComments: RemoteForumComment[] = []
  for (const top of detail.comments) {
    if (top.id === commentId) {
      removed += 1 + (top.replies?.length ?? 0)
      continue
    }
    const prevReplies = top.replies ?? []
    const keptReplies = prevReplies.filter(r => r.id !== commentId)
    removed += prevReplies.length - keptReplies.length
    nextComments.push({ ...top, replies: keptReplies })
  }
  return {
    post: { ...detail.post, commentCount: Math.max(0, detail.post.commentCount - removed) },
    comments: nextComments,
  }
}
