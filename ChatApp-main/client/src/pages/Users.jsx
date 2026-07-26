import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

// Avatar initials fallback
function Avatar({ user, size = "md" }) {
    const sizes = { sm: "w-8 h-8 text-xs", md: "w-11 h-11 text-sm", lg: "w-14 h-14 text-base" };
    const initials = user.name?.charAt(0).toUpperCase() || "?";

    if (user.avatar) {
        return (
            <img
                src={user.avatar}
                alt={user.name}
                className={`${sizes[size]} rounded-full object-cover flex-shrink-0`}
            />
        );
    }
    return (
        <div className={`${sizes[size]} rounded-full bg-indigo-100 text-indigo-600 font-bold flex items-center justify-center flex-shrink-0`}>
            {initials}
        </div>
    );
}

function Users() {
    const navigate = useNavigate();
    const { user, token, logout, updateAvatar } = useAuth();
    const { onlineUsers } = useSocket();

    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef(null);

    // Fetch all users except self
    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const res = await axios.get(`${API_URL}/api/users`, {
                    headers: { Authorization: token },
                });
                setUsers(res.data.users);
            } catch {
                // token expired — force logout
                logout();
            } finally {
                setLoading(false);
            }
        };
        fetchUsers();
    }, [token, logout]);

    const handleLogout = () => {
        logout();
        navigate("/login");
    };

    // Upload avatar to Cloudinary via backend
    const handleAvatarUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const formData = new FormData();
        formData.append("avatar", file);
        setUploading(true);

        try {
            const res = await axios.post(`${API_URL}/api/auth/upload-avatar`, formData, {
                headers: {
                    Authorization: token,
                    "Content-Type": "multipart/form-data",
                },
            });
            updateAvatar(res.data.avatar);
        } catch (err) {
            console.error("Avatar upload failed", err.message);
        } finally {
            setUploading(false);
        }
    };

    // Filter users by search
    const filteredUsers = users.filter((u) =>
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.email.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-blue-100 flex flex-col">

            {/* ── Top Navbar ─────────────────────────────────────────── */}
            <header className="bg-white shadow-sm px-6 py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                        <Avatar user={user} size="md" />
                        {/* Hover overlay for avatar upload */}
                        <div className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                            {uploading ? (
                                <svg className="w-4 h-4 text-white animate-spin" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                                </svg>
                            ) : (
                                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                            )}
                        </div>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleAvatarUpload}
                        />
                    </div>
                    <div>
                        <p className="font-semibold text-gray-800 text-sm">{user?.name}</p>
                        <p className="text-xs text-green-500 font-medium">● Online</p>
                    </div>
                </div>

                <h1 className="text-lg font-bold text-indigo-600 hidden sm:block">💬 ChatApp</h1>

                <button
                    onClick={handleLogout}
                    className="px-4 py-1.5 bg-red-500 hover:bg-red-600 text-white text-sm font-semibold rounded-lg transition"
                >
                    Logout
                </button>
            </header>

            {/* ── Main Content ────────────────────────────────────────── */}
            <main className="flex-1 max-w-lg w-full mx-auto px-4 py-6">

                {/* Search box */}
                <div className="relative mb-4">
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input
                        type="text"
                        placeholder="Search users..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 shadow-sm"
                    />
                </div>

                {/* Users list */}
                <div className="bg-white rounded-2xl shadow-md overflow-hidden">
                    <div className="px-5 py-3 border-b border-gray-100">
                        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">
                            {filteredUsers.length} User{filteredUsers.length !== 1 ? "s" : ""}
                        </p>
                    </div>

                    {loading ? (
                        <div className="flex items-center justify-center py-16">
                            <svg className="w-6 h-6 text-indigo-400 animate-spin" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                            </svg>
                        </div>
                    ) : filteredUsers.length === 0 ? (
                        <div className="text-center py-16 text-gray-400 text-sm">
                            {search ? "No users found" : "No other users registered yet"}
                        </div>
                    ) : (
                        <ul className="divide-y divide-gray-50">
                            {filteredUsers.map((u) => {
                                const isOnline = onlineUsers.includes(u._id);
                                return (
                                    <li
                                        key={u._id}
                                        onClick={() => navigate(`/chat/${u._id}`)}
                                        className="flex items-center gap-3 px-5 py-4 hover:bg-indigo-50 cursor-pointer transition"
                                    >
                                        {/* Avatar with online dot */}
                                        <div className="relative">
                                            <Avatar user={u} size="md" />
                                            {isOnline && (
                                                <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-400 border-2 border-white rounded-full" />
                                            )}
                                        </div>

                                        {/* Name + status */}
                                        <div className="flex-1 min-w-0">
                                            <p className="font-semibold text-gray-800 text-sm truncate">{u.name}</p>
                                            <p className="text-xs text-gray-400 truncate">
                                                {isOnline ? (
                                                    <span className="text-green-500 font-medium">Online</span>
                                                ) : (
                                                    `Last seen ${new Date(u.lastSeen).toLocaleDateString()}`
                                                )}
                                            </p>
                                        </div>

                                        {/* Chat arrow */}
                                        <svg className="w-4 h-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                        </svg>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>

                <p className="text-center text-xs text-gray-400 mt-4">
                    Click any user to open a chat
                </p>
            </main>
        </div>
    );
}

export default Users;
