# PromptKeeper - AI Prompt Management Platform

Nền tảng quản lý và chia sẻ AI prompts, giống Pinterest nhưng dành cho prompts.

## ✨ Tính năng

### Người dùng
- 🔐 Đăng nhập/Đăng ký (Email + Google OAuth)
- 📝 Tạo, chỉnh sửa, xóa prompts
- 🖼️ Upload ảnh minh họa (Cloudinary)
- 🏷️ Phân loại theo tags và boards
- ❤️ Like, lưu, bình luận prompts
- 👤 Trang cá nhân với prompts của mình
- 🔔 Thông báo real-time
- 🌙 Dark mode
- 📱 Responsive design

### Admin
- 📊 Dashboard thống kê
- 👥 Quản lý người dùng
- 📌 Quản lý prompts
- 💬 Quản lý bình luận
- 📈 Xem hoạt động hệ thống

## 🛠️ Tech Stack

### Frontend
- React 18 + Vite
- Redux Toolkit (State management)
- React Router v6
- Tailwind CSS
- Material Symbols Icons

### Backend
- Node.js + Express
- MongoDB + Mongoose
- JWT Authentication
- Passport.js (Google OAuth)
- Cloudinary (Image storage)
- Express Rate Limit

## 📦 Cài đặt

### 1. Clone repository

```bash
git clone https://github.com/your-username/promptkeeper.git
cd promptkeeper
```

### 2. Cài đặt Backend

```bash
cd backend
npm install
```

Tạo file `.env` từ `.env.example`:
```bash
cp .env.example .env
```

Cập nhật các biến môi trường trong `backend/.env`:
- MongoDB URI
- Cloudinary credentials
- JWT Secret
- Google OAuth credentials (xem GOOGLE_OAUTH_SETUP.md)

### 3. Cài đặt Frontend

```bash
cd frontend
npm install
```

Tạo file `.env` từ `.env.example`:
```bash
cp .env.example .env
```

Cập nhật `VITE_API_URL` nếu cần.

### 4. Khởi động ứng dụng

**Backend:**
```bash
cd backend
npm run dev
```

**Frontend:**
```bash
cd frontend
npm run dev
```

Mở trình duyệt: `http://localhost:3001` (hoặc port được hiển thị)

## 🔑 Cấu hình Google OAuth

Xem hướng dẫn chi tiết trong file [GOOGLE_OAUTH_SETUP.md](./GOOGLE_OAUTH_SETUP.md)

## 📁 Cấu trúc thư mục

```
promptkeeper/
├── backend/
│   ├── config/          # Cấu hình (Passport, etc.)
│   ├── models/          # MongoDB models
│   ├── routes/          # API routes
│   ├── utils/           # Utilities
│   ├── app.js           # Express app
│   └── .env.example     # Environment variables template
├── frontend/
│   ├── src/
│   │   ├── components/  # React components
│   │   ├── pages/       # Page components
│   │   ├── store/       # Redux store
│   │   └── App.jsx      # Main app component
│   └── .env.example     # Environment variables template
└── README.md
```

## 🚀 Deployment

### Backend (Node.js)
- Heroku, Railway, Render, hoặc VPS
- Cập nhật `MONGODB_URI` với MongoDB Atlas
- Set `NODE_ENV=production`
- Cập nhật `ALLOWED_ORIGINS` với domain production

### Frontend (React)
- Vercel, Netlify, hoặc cPanel
- Build: `npm run build`
- Cập nhật `VITE_API_URL` với API production URL

### Google OAuth Production
- Thêm production URLs vào Google Cloud Console:
  - Authorized JavaScript origins: `https://yourdomain.com`
  - Authorized redirect URIs: `https://api.yourdomain.com/api/auth/google/callback`

## 🔒 Bảo mật

- ✅ JWT authentication
- ✅ Password hashing (bcrypt)
- ✅ Rate limiting
- ✅ CORS configuration
- ✅ Input validation
- ✅ XSS protection
- ⚠️ KHÔNG commit file `.env` lên Git

## 📝 License

MIT License

## 👨‍💻 Tác giả

Phan Quốc Duy

## 🤝 Đóng góp

Pull requests are welcome! For major changes, please open an issue first.

## 📧 Liên hệ

- Email: phanquocduy1312@gmail.com
- GitHub: [@your-username](https://github.com/your-username)
