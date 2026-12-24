export type Tables = {
  chores: {
    id: string;
    space_id: string;
    title: string;
    assignee: string;
    due_date: string;
    done: boolean;
    completed_by: string | null;
    completed_at: string | null;
    created_by: string;
    created_at: string;
    version: number;
  };
  grocery_items: {
    id: string;
    space_id: string;
    name: string;
    quantity: string | null;
    assignee: string | null;
    done: boolean;
    purchased_by: string | null;
    purchased_at: string | null;
    created_by: string;
    created_at: string;
    version: number;
  };
  expenses: {
    id: string;
    space_id: string;
    description: string;
    amount_paise: number;
    payer: string;
    split_mode: string;
    incurred: string;
    request_id: string;
    created_by: string;
    created_at: string;
  };
  expense_shares: {
    id: string;
    space_id: string;
    expense_id: string;
    member: string;
    share_paise: number;
    created_at: string;
  };
  settlements: {
    id: string;
    space_id: string;
    sender: string;
    recipient: string;
    amount_paise: number;
    request_id: string;
    created_by: string;
    created_at: string;
  };
  spaces: {
    id: string;
    name: string;
    creator: string;
    timezone: string;
    created_at: string;
  };
  memberships: {
    id: string;
    space_id: string;
    user_id: string;
    role: string;
    joined_at: string;
    created_at: string;
  };
  profiles: {
    id: string;
    display_name: string;
    avatar: string | null;
    created_at: string;
  };
  invitations: {
    id: string;
    space_id: string;
    digest: string;
    expires_at: string;
    redeemed_at: string | null;
    revoked_at: string | null;
    created_at: string;
  };
};

export type LocalUser = {
  id: string;
  email: string;
  password_salt: string;
  password_hash: string;
  created_at: string;
};

export type LocalDb = {
  version: 1;
  users: LocalUser[];
  profiles: Tables["profiles"][];
  spaces: Tables["spaces"][];
  memberships: Tables["memberships"][];
  expenses: Tables["expenses"][];
  expense_shares: Tables["expense_shares"][];
  settlements: Tables["settlements"][];
  chores: Tables["chores"][];
  grocery_items: Tables["grocery_items"][];
  invitations: Tables["invitations"][];
};

export type RpcResponse<T> = { data: T | null; error: { message: string } | null };
export type SessionUser = { id: string; email: string };
export type Session = { user: SessionUser } | null;
