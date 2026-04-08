import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { selectIsAuthenticated } from '../store/slices/authSlice';
import { toast } from 'react-toastify';

function PinCard({ pin, onClick, style }) {
  const navigate = useNavigate();
  const isAuthenticated = useSelector(selectIsAuthenticated);

  const handleSave = async (e) => {
    e.stopPropagation();
    if (!isAuthenticated) {
      toast.warning('Vui lòng đăng nhập để lưu prompt!');
      setTimeout(() => navigate('/login'), 1500);
      return;
    }
    // TODO: Implement save functionality
    toast.success('Đã lưu prompt!');
  };

  // Get aspect ratio class based on pin id
  const getAspectRatioClass = (id) => {
    const aspectRatios = ['aspect-[3/4]', 'aspect-[2/3]', 'aspect-[4/5]', 'aspect-[1/1]', 'aspect-[5/4]'];
    let hash = 0;
    const str = String(id);
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return aspectRatios[Math.abs(hash) % aspectRatios.length];
  };

  const aspectClass = getAspectRatioClass(pin.id);

  return (
    <div className="pin-card-wrapper group animate-fade-in-up" style={style}>
      <div
        className={`card-enhanced pin-card-enhanced ${aspectClass} hover-lift-smooth`}
        onClick={() => onClick(pin.id)}
        role="button"
        tabIndex={0}
        aria-label={`Xem chi tiết ${pin.category}`}
      >
        <img
          src={pin.image}
          alt={pin.category}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover block"
          style={{ background: '#f0f0f0' }}
        />
        <div className="pin-overlay-enhanced"></div>
        <button
          className="pin-save-btn btn-ripple"
          onClick={handleSave}
          aria-label="Lưu"
        >
          Lưu
        </button>
      </div>
      
      <div className="mt-2 px-1 flex justify-between items-start">
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-gray-900 dark:text-gray-100 text-xs sm:text-sm line-clamp-1">
            {pin.category}
          </h3>
          <p className="text-gray-600 dark:text-gray-400 text-[11px] sm:text-xs line-clamp-2 mt-0.5">
            {pin.prompt}
          </p>
          <div className="flex items-center gap-2 sm:gap-3 mt-1 text-[10px] sm:text-[11px] text-gray-400">
            <span className="flex items-center gap-0.5 sm:gap-1 hover:text-red-500 transition-colors" aria-label={`${pin.likes || 0} lượt thích`}>
              <span className="material-symbols-rounded text-xs sm:text-sm">favorite</span>
              {pin.likes || 0}
            </span>
            <span className="flex items-center gap-0.5 sm:gap-1 hover:text-blue-500 transition-colors" aria-label={`${pin.views || 0} lượt xem`}>
              <span className="material-symbols-rounded text-xs sm:text-sm">visibility</span>
              {pin.views || 0}
            </span>
          </div>
        </div>
        <button
          className="w-7 h-7 sm:w-8 sm:h-8 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center justify-center shrink-0 text-gray-900 dark:text-gray-100 transition-all hover:scale-110 hover:rotate-90"
          aria-label="Tùy chọn"
        >
          <span className="material-symbols-rounded text-lg sm:text-xl">more_horiz</span>
        </button>
      </div>
    </div>
  );
}

export default PinCard;
