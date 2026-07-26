import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function Login() {
    const navigate = useNavigate();
    const { login } = useAuth();

    const [formData, setFormData] = useState({ email: "", password: "" });
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            const res = await axios.post(`${API_URL}/api/auth/login`, formData);
            // Store in Context (which also persists to localStorage)
            login(res.data.user, res.data.token);
            navigate("/users");
        } catch (err) {
            setError(err.response?.data?.message || "Login failed");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-panel">
                <div className="auth-illustration">
                    <div className="auth-badge">Private & fast</div>
                    <h2>Welcome back</h2>
                    <p>Sign in to continue your conversations with a sleek, secure experience.</p>
                    <ul>
                        <li>Instant message delivery</li>
                        <li>Encrypted and trusted</li>
                        <li>Built for modern teams</li>
                    </ul>
                </div>

                <div className="auth-card">
                    <div className="auth-card__header">
                        <div className="auth-icon">🔐</div>
                        <h2>Login</h2>
                        <p>Access your account</p>
                    </div>

                    {error && <div className="auth-error">{error}</div>}

                    <form onSubmit={handleSubmit} className="auth-form">
                        <div className="auth-form__group">
                            <label className="auth-label" htmlFor="email">Email</label>
                            <input
                                id="email"
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="Enter your email"
                                required
                                className="auth-input"
                            />
                        </div>

                        <div className="auth-form__group">
                            <label className="auth-label" htmlFor="password">Password</label>
                            <input
                                id="password"
                                type="password"
                                name="password"
                                value={formData.password}
                                onChange={handleChange}
                                placeholder="Enter your password"
                                required
                                className="auth-input"
                            />
                        </div>

                        <button type="submit" disabled={loading} className="auth-button">
                            {loading ? "Signing in..." : "Login"}
                        </button>
                    </form>

                    <p className="auth-link-row">
                        Don&apos;t have an account?{' '}
                        <Link to="/register" className="auth-link">
                            Register
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
}

export default Login;
