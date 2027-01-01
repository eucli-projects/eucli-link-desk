import { describe, expect, it } from 'vitest'
import {
  appendCommentToDetail,
  appendGroupMessage,
  patchAccountInList,
  removeAccountFromList,
  removeBoardAndPosts,
  removeCommentFromDetail,
  removeGroupSelection,
} from './adminState'
import type {
  RemoteAccount,
  RemoteForumBoard,
  RemoteForumPost,
  RemoteForumPostDetail,
  RemoteGroup,
} from './types'

const sampleAccounts: RemoteAccount[] = [
  {
    id: 'acc_1',
    username: 'boss',
    displayName: 'Boss',
    role: 'admin',
    status: 'active',
    createdAt: '2027-01-01T00:00:00Z',
    updatedAt: '2027-01-01T00:00:00Z',
  },
  {
    id: 'acc_2',
    username: 'alice',
    displayName: 'Alice',
    role: 'user',
    status: 'active',
    createdAt: '2027-01-01T00:00:00Z',
    updatedAt: '2027-01-01T00:00:00Z',
  },
]

describe('桌面视窗精准局部更新纯函数', () => {
  it('patchAccountInList 与 removeAccountFromList 仅修改受影响账号条目', () => {
    const disabledAlice: RemoteAccount = { ...sampleAccounts[1], status: 'disabled' }
    const patched = patchAccountInList(sampleAccounts, disabledAlice)
    expect(patched[0]).toBe(sampleAccounts[0])
    expect(patched[1].status).toBe('disabled')

    const remaining = removeAccountFromList(patched, 'ALICE')
    expect(remaining).toHaveLength(1)
    expect(remaining[0].username).toBe('boss')
  })

  it('removeGroupSelection 与 appendGroupMessage 精准同步群列表与消息', () => {
    const groups: RemoteGroup[] = [
      { id: 'grp_1', name: 'Public', visibility: 'public', creatorId: 'acc_1', memberCount: 2, messageCount: 0, createdAt: '' },
      { id: 'grp_2', name: 'Private', visibility: 'private', creatorId: 'acc_1', memberCount: 1, messageCount: 3, createdAt: '' },
    ]
    const appended = appendGroupMessage(groups, [], {
      id: 'msg_1',
      seq: 1,
      groupId: 'grp_1',
      senderId: 'acc_1',
      senderUsername: 'boss',
      senderDisplayName: 'Boss',
      content: 'hello',
      createdAt: '',
    })
    expect(appended.groups[0].messageCount).toBe(1)
    expect(appended.groups[1]).toBe(groups[1])
    expect(appended.messages).toHaveLength(1)

    const removed = removeGroupSelection(appended.groups, 'grp_1', 'grp_1')
    expect(removed.groups).toHaveLength(1)
    expect(removed.selectedGroupId).toBeNull()
  })

  it('论坛局部更新精确处理板块级联与两层评论回复增删', () => {
    const boards: RemoteForumBoard[] = [
      { id: 'brd_1', name: 'RFC', creatorId: 'acc_1', creatorUsername: 'boss', postCount: 1, createdAt: '' },
      { id: 'brd_2', name: 'Misc', creatorId: 'acc_1', creatorUsername: 'boss', postCount: 1, createdAt: '' },
    ]
    const posts: RemoteForumPost[] = [
      { id: 'pst_1', boardId: 'brd_1', title: 'A', content: 'body', authorId: 'acc_1', authorUsername: 'boss', authorDisplayName: 'Boss', commentCount: 0, createdAt: '' },
      { id: 'pst_2', boardId: 'brd_2', title: 'B', content: 'body', authorId: 'acc_1', authorUsername: 'boss', authorDisplayName: 'Boss', commentCount: 0, createdAt: '' },
    ]
    const cleaned = removeBoardAndPosts(boards, posts, 'brd_1')
    expect(cleaned.boards.map(b => b.id)).toEqual(['brd_2'])
    expect(cleaned.posts.map(p => p.id)).toEqual(['pst_2'])

    let detail: RemoteForumPostDetail | null = { post: posts[0], comments: [] }
    detail = appendCommentToDetail(detail, {
      id: 'cmt_1',
      postId: 'pst_1',
      authorId: 'acc_2',
      authorUsername: 'alice',
      authorDisplayName: 'Alice',
      content: 'top',
      createdAt: '',
    })
    detail = appendCommentToDetail(detail, {
      id: 'cmt_2',
      postId: 'pst_1',
      parentCommentId: 'cmt_1',
      authorId: 'acc_1',
      authorUsername: 'boss',
      authorDisplayName: 'Boss',
      content: 'reply',
      createdAt: '',
    })
    expect(detail?.post.commentCount).toBe(2)
    expect(detail?.comments[0].replies).toHaveLength(1)

    const afterDeleteReply = removeCommentFromDetail(detail, 'cmt_2')
    expect(afterDeleteReply?.post.commentCount).toBe(1)
    expect(afterDeleteReply?.comments[0].replies).toHaveLength(0)

    const afterDeleteTop = removeCommentFromDetail(detail, 'cmt_1')
    expect(afterDeleteTop?.post.commentCount).toBe(0)
    expect(afterDeleteTop?.comments).toHaveLength(0)
  })
})
