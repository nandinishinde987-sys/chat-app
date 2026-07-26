import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

// Avatar component with initials fallback
function Avatar({ user, size = "md" }) {
    const sizes = { sm: "w-8 h-8 text-xs", md: "w-10 h-10 text-sm" };
    const initials = user?.name?.charAt(0).toUpperCase() || "?";

    if (user?.avatar) {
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

// Format message timestamp
function formatTime(date) {
    return new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function Chat() {
    const { userId: otherUserId } = useParams();
    const navigate = useNavigate();
    const { user, token } = useAuth();
    const { socket, onlineUsers } = useSocket();

    const [otherUser, setOtherUser] = useState(null);
    const [messages, setMessages] = useState([]);
    const [text, setText] = useState("");
    const [loading, setLoading] = useState(true);
    const [isTyping, setIsTyping] = useState(false);

    const messagesEndRef = useRef(null);
    const typingTimeoutRef = useRef(null);

    const isOtherOnline = onlineUsers.includes(otherUserId);

    // Scroll to bottom whenever messages change
    const scrollToBottom = useCallback(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, []);

    useEffect(() => {
        scrollToBottom();
    }, [messages, scrollToBottom]);

    // Fetch other user info + message history
    useEffect(() => {
        const fetchData = async () => {
            try {
                const [usersRes, msgsRes] = await Promise.all([
                    axios.get(`${API_URL}/api/users`, {
                        headers: { Authorization: token },
                    }),
                    axios.get(`${API_URL}/api/messages/${otherUserId}`, {
                        headers: { Authorization: token },
                    }),
                ]);

                const found = usersRes.data.users.find((u) => u._id === otherUserId);
                setOtherUser(found || null);
                setMessages(msgsRes.data.messages);
            } catch {
                navigate("/users");
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [otherUserId, token, navigate]);

    // Socket event listeners
    useEffect(() => {
        if (!socket) return;

        // Receive new message in real-time
        const handleNewMessage = (msg) => {
            // Only add if it belongs to this conversation
            const isRelevant =
                (msg.sender._id === otherUserId && msg.receiver._id === user.id) ||
                (msg.sender._id === user.id && msg.receiver._id === otherUserId);

            if (isRelevant) {
                setMessages((prev) => {
                    // Avoid duplicates (socket echoes to sender too)
                    const exists = prev.some((m) => m._id === msg._id);
                    return exists ? prev : [...prev, msg];
                });
            }
        };

        // Typing indicator from the other user
        const handleTyping = ({ senderId }) => {
            if (senderId === otherUserId) setIsTyping(true);
        };

        const handleStopTyping = ({ senderId }) => {
            if (senderId === otherUserId) setIsTyping(false);
        };

        socket.on("newMessage", handleNewMessage);
        socket.on("userTyping", handleTyping);
        socket.on("userStopTyping", handleStopTyping);

        return () => {
            socket.off("newMessage", handleNewMessage);
            socket.off("userTyping", handleTyping);
            socket.off("userStopTyping", handleStopTyping);
        };
    }, [socket, otherUserId, user.id]);

    // Send message via socket
    const handleSend = (e) => {
        e.preventDefault();
        if (!text.trim() || !socket) return;

        socket.emit("sendMessage", { receiverId: otherUserId, text: text.trim() });
        socket.emit("stopTyping", { receiverId: otherUserId });
        setText("");

        // Clear pending typing timeout
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };

    // Emit typing / stop-typing events
    const handleTextChange = (e) => {
        setText(e.target.value);

        if (!socket) return;

        socket.emit("typing", { receiverId: otherUserId });

        // Auto stop-typing after 2s of no keystrokes
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
            socket.emit("stopTyping", { receiverId: otherUserId });
        }, 2000);
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-blue-100 flex items-center justify-center">
                <svg className="w-8 h-8 text-indigo-400 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                </svg>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-blue-100 flex flex-col">

            {/* ── Chat Header ─────────────────────────────────────────── */}
            <header className="bg-white shadow-sm px-4 py-3 flex items-center gap-3">
                {/* Back button */}
                <button
                    onClick={() => navigate("/users")}
                    className="p-1.5 rounded-lg hover:bg-gray-100 transition"
                    aria-label="Go back"
                >
                    <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                </button>

                {/* Other user avatar + name */}
                <div className="relative">
                    <Avatar user={otherUser} size="md" />
                    {isOtherOnline && (
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-400 border-2 border-white rounded-full" />
                    )}
                </div>

                <div className="flex-1">
                    <p className="font-semibold text-gray-800 text-sm">{otherUser?.name || "User"}</p>
                    <p className="text-xs text-gray-400">
                        {isTyping ? (
                            <span className="text-indigo-500 font-medium">typing...</span>
                        ) : isOtherOnline ? (
                            <span className="text-green-500 font-medium">Online</span>
                        ) : (
                            `Last seen ${otherUser?.lastSeen ? new Date(otherUser.lastSeen).toLocaleDateString() : "recently"}`
                        )}
                    </p>
                </div>
            </header>

            {/* ── Messages Area ────────────────────────────────────────── */}
            <main className="flex-1 overflow-y-auto px-4 py-4 max-w-2xl w-full mx-auto space-y-2">
                {messages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-gray-400 text-sm py-16">
                        <svg className="w-12 h-12 mb-3 text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        <p>No messages yet — say hello!</p>
                    </div>
                ) : (
                    messages.map((msg) => {
                        const isMine = msg.sender._id === user.id || msg.sender === user.id;
                        return (
                            <div
                                key={msg._id}
                                className={`flex items-end gap-2 ${isMine ? "flex-row-reverse" : "flex-row"}`}
                            >
                                {/* Avatar only for other user messages */}
                                {!isMine && <Avatar user={otherUser} size="sm" />}

                                {/* Bubble */}
                                <div
                                    className={`max-w-xs lg:max-w-md px-4 py-2.5 rounded-2xl text-sm shadow-sm ${
                                        isMine
                                            ? "bg-indigo-600 text-white rounded-br-sm"
                                            : "bg-white text-gray-800 rounded-bl-sm"
                                    }`}
                                >
                                    <p className="leading-relaxed break-words">{msg.text}</p>
                                    <p className={`text-xs mt-1 ${isMine ? "text-indigo-200" : "text-gray-400"} text-right`}>
                                        {formatTime(msg.createdAt)}
                                        {isMine && (
                                            <span className="ml-1">{msg.seen ? " ✓✓" : " ✓"}</span>
                                        )}
                                    </p>
                                </div>
                            </div>
                        );
                    })
                )}

                {/* Typing indicator bubble */}
                {isTyping && (
                    <div className="flex items-end gap-2">
                        <Avatar user={otherUser} size="sm" />
                        <div className="bg-white px-4 py-3 rounded-2xl rounded-bl-sm shadow-sm">
                            <div className="flex gap-1">
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:0ms]" />
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:150ms]" />
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:300ms]" />
                            </div>
                        </div>
                    </div>
                )}

                {/* Invisible anchor to scroll to */}
                <div ref={messagesEndRef} />
            </main>

            {/* ── Message Input ────────────────────────────────────────── */}
            <div className="bg-white border-t border-gray-100 px-4 py-3">
                <form
                    onSubmit={handleSend}
                    className="max-w-2xl mx-auto flex items-center gap-2"
                >
                    <input
                        type="text"
                        value={text}
                        onChange={handleTextChange}
                        placeholder={`Message ${otherUser?.name || ""}...`}
                        autoFocus
                        className="flex-1 px-4 py-2.5 bg-gray-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 transition"
                    />
                    <button
                        type="submit"
                        disabled={!text.trim()}
                        className="p-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl transition"
                        aria-label="Send message"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                        </svg>
                    </button>
                </form>
            </div>
        </div>
    );
}

export default Chat;
