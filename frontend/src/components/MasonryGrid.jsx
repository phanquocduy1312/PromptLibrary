import { useEffect, useRef, useState, useCallback } from 'react';
import PinCard from './PinCard';

function MasonryGrid({ pins, onPinClick }) {
  const containerRef = useRef(null);
  const [layout, setLayout] = useState([]);
  const [containerHeight, setContainerHeight] = useState(0);
  const resizeTimeoutRef = useRef(null);

  // Get column count based on window width
  const getColumnCount = useCallback(() => {
    const width = window.innerWidth;
    if (width >= 1536) return 6; // 2xl: 1536px+
    if (width >= 1280) return 5; // xl: 1280px - 1535px
    if (width >= 1024) return 4; // lg: 1024px - 1279px
    if (width >= 768) return 3;  // md: 768px - 1023px
    if (width >= 640) return 3;  // sm: 640px - 767px
    if (width >= 480) return 2;  // xs: 480px - 639px
    return 2; // mobile: < 480px
  }, []);

  // Get aspect ratio class for consistent sizing
  const getAspectRatioClass = useCallback((seedStr) => {
    const aspectRatios = ['aspect-[3/4]', 'aspect-[2/3]', 'aspect-[4/5]', 'aspect-[1/1]', 'aspect-[5/4]'];
    let hash = 0;
    if (!seedStr) return aspectRatios[0];
    const str = String(seedStr);
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return aspectRatios[Math.abs(hash) % aspectRatios.length];
  }, []);

  // Get numeric aspect ratio for height calculation
  const getNumericAspect = useCallback((seedStr) => {
    const classStr = getAspectRatioClass(seedStr);
    switch(classStr) {
      case 'aspect-[3/4]': return 3/4;
      case 'aspect-[2/3]': return 2/3;
      case 'aspect-[4/5]': return 4/5;
      case 'aspect-[1/1]': return 1/1;
      case 'aspect-[5/4]': return 5/4;
      default: return 3/4;
    }
  }, [getAspectRatioClass]);

  // Compute layout with absolute positioning
  const computeLayout = useCallback(() => {
    if (!containerRef.current || pins.length === 0) return;

    const container = containerRef.current;
    const containerWidth = container.clientWidth;
    
    if (containerWidth < 100) return; // Wait for proper width

    const columnCount = getColumnCount();
    const gap = window.innerWidth < 640 ? 12 : 16; // Smaller gap on mobile
    const columnWidth = Math.floor((containerWidth - (columnCount - 1) * gap) / columnCount);
    
    if (columnWidth <= 0) return;

    const columnHeights = Array(columnCount).fill(0);
    const newLayout = [];

    pins.forEach((pin) => {
      const aspect = getNumericAspect(pin.id);
      
      // Find shortest column
      let minCol = 0;
      for (let i = 1; i < columnCount; i++) {
        if (columnHeights[i] < columnHeights[minCol]) minCol = i;
      }
      
      const left = minCol * (columnWidth + gap);
      const top = columnHeights[minCol];
      const imageHeight = columnWidth / aspect;
      
      // Adjust text height based on screen size
      const textHeight = window.innerWidth < 640 ? 80 : 100;
      const totalHeight = imageHeight + textHeight;
      
      newLayout.push({
        pin,
        left,
        top,
        width: columnWidth,
        height: imageHeight,
        totalHeight,
        aspectClass: getAspectRatioClass(pin.id)
      });
      
      columnHeights[minCol] += totalHeight + gap;
    });

    setLayout(newLayout);
    setContainerHeight(Math.max(...columnHeights));
  }, [pins, getColumnCount, getNumericAspect, getAspectRatioClass]);

  // Compute layout on mount and when pins change
  useEffect(() => {
    computeLayout();
  }, [computeLayout]);

  // Handle window resize with debounce
  useEffect(() => {
    const handleResize = () => {
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current);
      }
      resizeTimeoutRef.current = setTimeout(() => {
        computeLayout();
      }, 250);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current);
      }
    };
  }, [computeLayout]);

  return (
    <div
      ref={containerRef}
      className="masonry-grid relative w-full"
      style={{ height: `${containerHeight}px`, minHeight: '100vh' }}
    >
      {layout.map((item) => (
        <div
          key={item.pin.id}
          className="pin-card-wrapper absolute"
          style={{
            left: `${item.left}px`,
            top: `${item.top}px`,
            width: `${item.width}px`,
            height: `${item.totalHeight}px`,
            transform: 'translate3d(0,0,0)',
            opacity: 1
          }}
        >
          <PinCard
            pin={item.pin}
            onClick={onPinClick}
            aspectClass={item.aspectClass}
          />
        </div>
      ))}
    </div>
  );
}

export default MasonryGrid;
