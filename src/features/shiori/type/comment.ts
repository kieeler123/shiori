export type DbCommentRow = {
  id: string;
  item_id: string;
  user_id: string;
  body: string;
  created_at: string;
  author?: {
    nickname: string | null;
    avatar_url: string | null;
  } | null;
};
