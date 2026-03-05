import { useEffect, useState } from 'react';
import { Trophy, Activity } from 'lucide-react';

interface LeaderboardEntry {
    rank: number;
    student_name: string;
    score: number;
    submitted_at: string;
}

interface LiveLeaderboardProps {
    examId: string;
}

const LiveLeaderboard: React.FC<LiveLeaderboardProps> = ({ examId }) => {
    const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
    const [isConnected, setIsConnected] = useState(false);

    useEffect(() => {
        // Get JWT from localStorage auth state
        const authDataStr = localStorage.getItem('auth');
        const token = authDataStr ? JSON.parse(authDataStr).state?.token : null;

        if (!token) return;

        // Use appropriate protocol (ws:// for http://, wss:// for https://)
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        // Connect to FastAPI backend running on port 8000
        const wsUrl = `${protocol}//localhost:8000/api/v1/exams/${examId}/leaderboard/ws?token=${token}`;

        const ws = new WebSocket(wsUrl);

        ws.onopen = () => {
            setIsConnected(true);
        };

        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                // The server can send a snapshot or updates
                // Based on backend expectations, it sends { type: 'leaderboard_snapshot', data: [...] }
                // Or just the raw array. We'll handle both.
                if (data.type === 'leaderboard_snapshot' && Array.isArray(data.data)) {
                    setLeaderboard(data.data);
                } else if (Array.isArray(data)) {
                    setLeaderboard(data);
                }
            } catch (err) {
                console.error("Failed to parse leaderboard message", err);
            }
        };

        ws.onclose = () => {
            setIsConnected(false);
        };

        return () => {
            ws.close();
        };
    }, [examId]);

    return (
        <div className="bg-white shadow rounded-lg overflow-hidden border border-gray-200">
            <div className="px-4 py-3 bg-indigo-600 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white flex items-center">
                    <Trophy className="w-4 h-4 mr-2" /> Live Leaderboard
                </h3>
                {isConnected ? (
                    <div className="flex items-center space-x-1 border border-indigo-400 bg-indigo-500 rounded-full px-2 py-0.5 shadow-inner">
                        <Activity className="w-3 h-3 text-green-300 animate-pulse" />
                        <span className="text-[10px] font-medium text-white uppercase tracking-wider">Live</span>
                    </div>
                ) : (
                    <span className="text-xs text-indigo-200">Connecting...</span>
                )}
            </div>

            <div className="max-h-96 overflow-y-auto">
                <ul className="divide-y divide-gray-100">
                    {leaderboard.length === 0 ? (
                        <li className="px-4 py-6 text-center text-sm text-gray-500">
                            No submissions yet.
                        </li>
                    ) : (
                        leaderboard.map((entry, idx) => (
                            <li key={idx} className="px-4 py-3 hover:bg-gray-50 transition-colors flex items-center justify-between">
                                <div className="flex items-center">
                                    <span className={`flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold mr-3 ${entry.rank === 1 ? 'bg-yellow-100 text-yellow-700 ring-1 ring-yellow-400' :
                                            entry.rank === 2 ? 'bg-gray-100 text-gray-600 ring-1 ring-gray-300' :
                                                entry.rank === 3 ? 'bg-orange-100 text-orange-700 ring-1 ring-orange-300' :
                                                    'text-gray-500'
                                        }`}>
                                        {entry.rank}
                                    </span>
                                    <p className="text-sm font-medium text-gray-900 truncate max-w-[120px]">
                                        {entry.student_name}
                                    </p>
                                </div>
                                <div className="text-sm font-semibold text-indigo-600">
                                    {entry.score} pts
                                </div>
                            </li>
                        ))
                    )}
                </ul>
            </div>
        </div>
    );
};

export default LiveLeaderboard;
