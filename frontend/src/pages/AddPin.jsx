import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { selectCurrentUser } from '../store/slices/authSlice';
import { Toast } from '../components/Toast';
import TagModal from '../components/TagModal';

function AddPin() {
  const navigate = useNavigate();
  const currentUser = useSelector(selectCurrentUser);
  const token = useSelector((state) => state.auth.token);
  
  const [formData, setFormData] = useState({
    title: '',
    prompt: '',
    refHint: '',
    boardId: ''
  });
  
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [boards, setBoards] = useState([]);
  const [selectedTags, setSelectedTags] = useState(new Set());
  const [showBoardDropdown, setShowBoardDropdown] = useState(false);
  const [showTagModal, setShowTagModal] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [selectedBoardName, setSelectedBoardName] = useState('Chọn bảng');

  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  useEffect(() => {
    loadBoards();
  }, []);

  const loadBoards = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/boards`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to load boards');
      const data = await response.json();
      setBoards(data);
    } catch (error) {
      console.error('Error loading boards:', error);
      Toast.error('Không thể tải danh sách bảng');
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleImageChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      Toast.error('Vui lòng chọn file ảnh!');
      return;
    }

    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      Toast.error('Kích thước ảnh không được vượt quá 10MB!');
      return;
    }

    try {
      // Compress image if needed
      const compressedFile = await compressImage(file);
      setImageFile(compressedFile);
      
      // Preview
      const reader = new FileReader();
      reader.onload = (ev) => {
        setImagePreview(ev.target.result);
      };
      reader.readAsDataURL(compressedFile);
    } catch (error) {
      console.error('Error processing image:', error);
      Toast.error('Lỗi khi xử lý ảnh');
    }
  };

  const compressImage = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target.result;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          // Resize if too large
          const maxDimension = 1920;
          if (width > maxDimension || height > maxDimension) {
            if (width > height) {
              height = (height / width) * maxDimension;
              width = maxDimension;
            } else {
              width = (width / height) * maxDimension;
              height = maxDimension;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          canvas.toBlob(
            (blob) => {
              resolve(new File([blob], file.name, { type: 'image/jpeg' }));
            },
            'image/jpeg',
            0.85
          );
        };
        img.onerror = reject;
      };
      reader.onerror = reject;
    });
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
  };

  const selectBoard = (board) => {
    setFormData({ ...formData, boardId: board._id });
    setSelectedBoardName(board.name);
    setShowBoardDropdown(false);
  };

  const handleTagsConfirm = (tags) => {
    setSelectedTags(tags);
    setShowTagModal(false);
  };

  const removeTag = (tag) => {
    const newTags = new Set(selectedTags);
    newTags.delete(tag);
    setSelectedTags(newTags);
  };

  const handlePublish = async () => {
    console.log('🎯 handlePublish called');
    console.log('📋 Form data:', formData);
    console.log('👤 Current user:', currentUser);
    console.log('🔑 Token:', token ? 'exists' : 'missing');
    console.log('🖼️ Image file:', imageFile ? 'exists' : 'missing');
    console.log('🏷️ Selected tags:', Array.from(selectedTags));
    
    // Validation
    if (!formData.title.trim()) {
      Toast.warning('Vui lòng nhập tiêu đề');
      return;
    }
    if (!formData.prompt.trim()) {
      Toast.warning('Vui lòng nhập prompt');
      return;
    }
    if (!formData.boardId) {
      Toast.warning('Vui lòng chọn bảng');
      return;
    }
    if (!imageFile) {
      Toast.warning('Vui lòng tải ảnh lên');
      return;
    }

    setIsPublishing(true);
    console.log('🚀 Starting publish process...');

    try {
      // Convert image to base64
      const reader = new FileReader();
      reader.readAsDataURL(imageFile);
      
      reader.onload = async () => {
        try {
          const imageBase64 = reader.result;
          console.log('📸 Image converted to base64, size:', imageBase64.length);

          // Create pin
          const pinData = {
            title: formData.title.trim(),
            prompt: formData.prompt.trim(),
            refHint: formData.refHint.trim(),
            image: imageBase64,
            board: formData.boardId,
            tags: Array.from(selectedTags),
            user: currentUser.username
          };

          console.log('📦 Sending pin data:', { 
            ...pinData, 
            image: `base64 (${imageBase64.length} chars)`,
            tags: pinData.tags,
            board: pinData.board
          });

          const url = `${API_BASE_URL}/pins`;
          console.log('🌐 API URL:', url);

          const response = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(pinData)
          });

          console.log('📡 Response status:', response.status);
          console.log('📡 Response ok:', response.ok);

          const responseText = await response.text();
          console.log('📄 Response text:', responseText);

          if (!response.ok) {
            let error;
            try {
              error = JSON.parse(responseText);
            } catch (e) {
              error = { error: responseText };
            }
            console.error('❌ Error response:', error);
            throw new Error(error.error || 'Failed to create pin');
          }

          const result = JSON.parse(responseText);
          console.log('✅ Pin created successfully:', result);

          Toast.success('Đã đăng thành công! Prompt của bạn đang chờ admin duyệt.');
          setTimeout(() => {
            navigate('/profile');
          }, 2000);
        } catch (error) {
          console.error('❌ Error in reader.onload:', error);
          console.error('❌ Error stack:', error.stack);
          Toast.error('Lỗi khi đăng: ' + error.message);
          setIsPublishing(false);
        }
      };

      reader.onerror = (error) => {
        console.error('❌ Error reading file:', error);
        Toast.error('Lỗi khi đọc file ảnh');
        setIsPublishing(false);
      };
    } catch (error) {
      console.error('❌ Error publishing:', error);
      console.error('❌ Error stack:', error.stack);
      Toast.error('Lỗi khi đăng: ' + error.message);
      setIsPublishing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header Bar */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 sm:px-6 py-3 flex items-center justify-between sticky top-0 z-10">
        <h1 className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white">Tạo Prompt</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={handlePublish}
            disabled={isPublishing}
            className="px-4 sm:px-6 py-2 sm:py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
          >
            {isPublishing ? 'Đang đăng...' : 'Đăng'}
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-3 sm:px-4 lg:px-6 py-4 sm:py-6 lg:py-8 pb-16 sm:pb-24 lg:pb-32">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
          <div className="grid md:grid-cols-2 gap-0 min-h-[500px] sm:min-h-[600px] lg:min-h-[700px]">
            
            {/* Left: Image Upload */}
            <div className="p-4 sm:p-6 lg:p-8 bg-gray-50 dark:bg-gray-900 border-b md:border-b-0 md:border-r border-gray-200 dark:border-gray-700">
              <label
                htmlFor="image-upload"
                className="block relative w-full aspect-[3/4] rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 hover:border-gray-400 dark:hover:border-gray-500 cursor-pointer transition-all overflow-hidden"
              >
                {imagePreview ? (
                  <div className="relative w-full h-full">
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        removeImage();
                      }}
                      className="absolute top-2 right-2 w-10 h-10 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center transition-all shadow-lg"
                    >
                      <span className="material-symbols-rounded text-[20px]">close</span>
                    </button>
                  </div>
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 sm:gap-3 text-gray-400 dark:text-gray-500">
                    <span className="material-symbols-rounded text-4xl sm:text-5xl">cloud_upload</span>
                    <p className="font-semibold text-sm sm:text-base">Tải ảnh lên</p>
                    <p className="text-xs sm:text-sm">Kéo thả hoặc nhấp</p>
                  </div>
                )}
              </label>
              <input
                type="file"
                id="image-upload"
                className="hidden"
                accept="image/*"
                onChange={handleImageChange}
              />
            </div>

            {/* Right: Form */}
            <div className="p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 bg-white dark:bg-gray-800">
              
              {/* Title */}
              <div>
                <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-2">
                  Tiêu đề
                </label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  placeholder="Thêm tiêu đề"
                  className="w-full text-2xl font-semibold border-0 border-b-2 border-gray-200 dark:border-gray-700 focus:border-gray-900 dark:focus:border-gray-300 py-2 bg-transparent text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none"
                />
              </div>

              {/* Prompt */}
              <div>
                <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-2">
                  Prompt Gemini
                </label>
                <textarea
                  name="prompt"
                  value={formData.prompt}
                  onChange={handleChange}
                  rows="4"
                  placeholder="Nhập câu lệnh bạn đã dùng..."
                  className="w-full text-sm resize-none border border-gray-300 dark:border-gray-600 rounded-lg px-4 py-3 bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Reference Hint */}
              <div>
                <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-2">
                  Gợi ý ảnh cần đưa vào
                </label>
                <textarea
                  name="refHint"
                  value={formData.refHint}
                  onChange={handleChange}
                  rows="3"
                  placeholder="Ví dụ: Ảnh selfie rõ mặt, phông nền sáng..."
                  className="w-full text-sm resize-none border border-gray-300 dark:border-gray-600 rounded-lg px-4 py-3 bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Board Selection */}
              <div>
                <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-2">
                  Bảng
                </label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowBoardDropdown(!showBoardDropdown)}
                    className="w-full flex items-center justify-between px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg hover:border-gray-400 dark:hover:border-gray-500 transition-colors bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                  >
                    <span>{selectedBoardName}</span>
                    <span className="material-symbols-rounded text-gray-400 dark:text-gray-500">expand_more</span>
                  </button>
                  
                  {showBoardDropdown && (
                    <div className="absolute left-0 right-0 mt-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-50 max-h-60 overflow-y-auto">
                      {boards.map((board) => (
                        <div
                          key={board._id}
                          onClick={() => selectBoard(board)}
                          className="px-4 py-3 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer border-b border-gray-100 dark:border-gray-700 last:border-b-0"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-xl">{board.icon || '📌'}</span>
                            <div>
                              <div className="font-semibold text-gray-900 dark:text-white">{board.name}</div>
                              {board.description && (
                                <div className="text-xs text-gray-500 dark:text-gray-400">{board.description}</div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Tags */}
              <div>
                <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-2">
                  Thẻ
                </label>
                <div className="flex flex-wrap gap-2 mb-3">
                  {Array.from(selectedTags).map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-900 dark:bg-gray-700 text-white text-sm rounded-full"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => removeTag(tag)}
                        className="hover:text-gray-300"
                      >
                        <span className="material-symbols-rounded text-sm">close</span>
                      </button>
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowTagModal(true)}
                  className="w-full flex items-center justify-start gap-2 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg hover:border-gray-400 dark:hover:border-gray-500 transition-colors bg-white dark:bg-gray-900"
                >
                  <span className="material-symbols-rounded text-gray-400 dark:text-gray-500">add</span>
                  <span className="text-gray-700 dark:text-gray-300">Thêm thẻ</span>
                </button>
              </div>

            </div>
          </div>
        </div>
      </div>

      {/* Tag Modal */}
      {showTagModal && (
        <TagModal
          selectedTags={selectedTags}
          onClose={() => setShowTagModal(false)}
          onConfirm={handleTagsConfirm}
        />
      )}

      {/* Click outside to close dropdown */}
      {showBoardDropdown && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setShowBoardDropdown(false)}
        />
      )}
    </div>
  );
}

export default AddPin;
