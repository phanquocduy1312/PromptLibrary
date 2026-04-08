function SkeletonGrid() {
  const skeletons = Array.from({ length: 8 }, (_, i) => i);
  const aspectRatios = ['aspect-[3/4]', 'aspect-[2/3]', 'aspect-[4/5]', 'aspect-[1/1]', 'aspect-[5/4]'];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
      {skeletons.map((_, index) => {
        const aspectRatio = aspectRatios[index % aspectRatios.length];
        return (
          <div key={index} className="animate-pulse">
            <div className={`${aspectRatio} bg-gray-200 dark:bg-gray-700 rounded-2xl w-full`}></div>
            <div className="mt-2 space-y-2">
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4"></div>
              <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default SkeletonGrid;
