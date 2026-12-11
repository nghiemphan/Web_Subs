// Lỗi có thông báo an toàn để hiển thị cho người dùng.
export class UserError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
