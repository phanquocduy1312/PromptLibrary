function BoardsTab({ boards }) {
  return (
    <div className="p-6">
      <h2 className="text-xl font-bold mb-6">Thống kê Boards</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {boards.map(board => {
          const boardInfo = board.boardInfo?.[0] || {};
          return (
            <div 
              key={board._id} 
              className="bg-white border rounded-xl p-6 hover:shadow-lg transition-shadow"
            >
              <div className="flex items-center gap-3 mb-4">
                <span className="text-4xl">{boardInfo.icon || '📌'}</span>
                <div className="flex-1">
                  <h4 className="font-bold">{boardInfo.name || 'Unknown'}</h4>
                  <p className="text-sm text-gray-500">{board.count || 0} prompts</p>
                </div>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Views:</span>
                  <span className="font-semibold">{board.totalViews || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Likes:</span>
                  <span className="font-semibold">{board.totalLikes || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Avg Views:</span>
                  <span className="font-semibold">
                    {board.count > 0 ? Math.round(board.totalViews / board.count) : 0}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default BoardsTab;
