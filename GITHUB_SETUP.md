# Hướng dẫn đẩy code lên GitHub

## 🔧 Chuẩn bị

### 1. Kiểm tra Git đã cài đặt chưa
```bash
git --version
```

Nếu chưa có, tải tại: https://git-scm.com/

### 2. Cấu hình Git (lần đầu)
```bash
git config --global user.name "Your Name"
git config --global user.email "your.email@example.com"
```

## 📤 Đẩy code lên GitHub

### Bước 1: Tạo repository trên GitHub

1. Vào https://github.com/
2. Click nút **"New"** hoặc **"+"** → **"New repository"**
3. Điền thông tin:
   - Repository name: `promptkeeper` (hoặc tên bạn muốn)
   - Description: "AI Prompt Management Platform"
   - Chọn **Public** hoặc **Private**
   - **KHÔNG** chọn "Initialize with README" (vì đã có rồi)
4. Click **"Create repository"**

### Bước 2: Khởi tạo Git trong project

Mở terminal/PowerShell tại thư mục gốc của project:

```bash
# Khởi tạo Git repository
git init

# Thêm tất cả files (trừ những file trong .gitignore)
git add .

# Commit lần đầu
git commit -m "Initial commit: PromptKeeper with Google OAuth"
```

### Bước 3: Kết nối với GitHub repository

Thay `your-username` và `promptkeeper` bằng thông tin của bạn:

```bash
# Thêm remote repository
git remote add origin https://github.com/your-username/promptkeeper.git

# Đổi branch thành main (nếu cần)
git branch -M main

# Push code lên GitHub
git push -u origin main
```

## 🔐 Xác thực GitHub

### Option 1: Personal Access Token (Recommended)

1. Vào GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)
2. Click **"Generate new token"** → **"Generate new token (classic)"**
3. Chọn scopes:
   - ✅ repo (full control)
4. Click **"Generate token"**
5. **Copy token** (chỉ hiện 1 lần!)
6. Khi push, dùng token làm password:
   - Username: `your-username`
   - Password: `ghp_xxxxxxxxxxxxx` (token vừa copy)

### Option 2: SSH Key

```bash
# Tạo SSH key
ssh-keygen -t ed25519 -C "your.email@example.com"

# Copy public key
cat ~/.ssh/id_ed25519.pub

# Thêm vào GitHub: Settings → SSH and GPG keys → New SSH key
# Paste public key vào

# Đổi remote sang SSH
git remote set-url origin git@github.com:your-username/promptkeeper.git
```

## 📝 Các lệnh Git thường dùng

### Cập nhật code lên GitHub
```bash
# Xem trạng thái files
git status

# Thêm files đã thay đổi
git add .

# Commit với message
git commit -m "Add Google OAuth login feature"

# Push lên GitHub
git push
```

### Tạo branch mới
```bash
# Tạo và chuyển sang branch mới
git checkout -b feature/new-feature

# Push branch mới lên GitHub
git push -u origin feature/new-feature
```

### Pull code mới nhất
```bash
git pull origin main
```

### Xem lịch sử commit
```bash
git log --oneline
```

## ⚠️ Lưu ý quan trọng

### ✅ ĐÃ được bảo vệ (không push lên GitHub)
- ✅ `.env` files (chứa secrets)
- ✅ `node_modules/` (dependencies)
- ✅ `dist/`, `build/` (build outputs)
- ✅ Logs files

### ❌ KHÔNG BAO GIỜ commit những file này:
- ❌ `.env` (chứa API keys, passwords)
- ❌ `node_modules/` (quá lớn, không cần thiết)
- ❌ Cloudinary credentials
- ❌ MongoDB connection strings
- ❌ JWT secrets
- ❌ Google OAuth secrets

### ✅ NÊN commit:
- ✅ `.env.example` (template không có secrets)
- ✅ Source code
- ✅ README.md
- ✅ Documentation
- ✅ `.gitignore`

## 🔍 Kiểm tra trước khi push

```bash
# Xem files sẽ được commit
git status

# Xem nội dung thay đổi
git diff

# Kiểm tra .env KHÔNG có trong danh sách
git status | grep .env
# Nếu thấy .env → NGUY HIỂM! Xóa khỏi staging:
git reset HEAD .env
```

## 🚨 Nếu đã commit .env nhầm

```bash
# Xóa file khỏi Git (giữ lại file local)
git rm --cached backend/.env
git rm --cached frontend/.env

# Commit lại
git commit -m "Remove .env files from Git"

# Push
git push
```

## 📦 Sau khi push lên GitHub

1. Vào repository trên GitHub
2. Kiểm tra:
   - ✅ Code đã lên đầy đủ
   - ✅ README.md hiển thị đẹp
   - ✅ `.env` files KHÔNG có
   - ✅ `.env.example` có
3. Thêm description và topics cho repository
4. Tạo Release (optional)

## 🎉 Hoàn thành!

Repository của bạn đã sẵn sàng trên GitHub!

Link repository: `https://github.com/your-username/promptkeeper`

## 📞 Cần trợ giúp?

- GitHub Docs: https://docs.github.com/
- Git Docs: https://git-scm.com/doc
