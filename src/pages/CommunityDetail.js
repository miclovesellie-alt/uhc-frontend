import React, { useState, useEffect, useContext } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api/api";
import { UserContext } from "../context/UserContext";
import { useToast } from "../components/Toast";
import { Users, PlayCircle, Trophy, Plus, Trash2, Edit3, UserMinus, UserPlus, ChevronLeft, Clock, BookOpen } from "lucide-react";

const BADGE = {
  private: { bg: "rgba(239,68,68,0.12)", color: "#ef4444" },
  public:  { bg: "rgba(16,185,129,0.12)", color: "#10b981" },
  open:    { bg: "rgba(14,165,233,0.12)", color: "#0ea5e9" },
  admin:   { bg: "rgba(245,158,11,0.12)", color: "#f59e0b" },
  "co-admin": { bg: "rgba(139,92,246,0.12)", color: "#8b5cf6" },
  member:  { bg: "rgba(100,116,139,0.12)", color: "#64748b" },
  waiting:   { bg: "rgba(245,158,11,0.12)", color: "#f59e0b" },
  active:    { bg: "rgba(16,185,129,0.12)", color: "#10b981" },
  completed: { bg: "rgba(100,116,139,0.12)", color: "#64748b" },
};

function Chip({ label }) {
  const c = BADGE[label] || { bg: "#f1f5f9", color: "#64748b" };
  return <span style={{ fontSize: "0.68rem", fontWeight: 700, padding: "2px 10px", borderRadius: 99, background: c.bg, color: c.color, textTransform: "capitalize" }}>{label}</span>;
}

function inputStyle(focused) {
  return {
    width: "100%", boxSizing: "border-box", padding: "10px 14px",
    borderRadius: 10, border: `1.5px solid ${focused ? "#10b981" : "var(--border,#e2e8f0)"}`,
    background: "var(--bg-input,#f8fafc)", fontSize: "0.875rem",
    outline: "none", color: "var(--text)", transition: "border-color .2s",
  };
}

function ConfirmModal({ message, onConfirm, onCancel, loading }) {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 2000, background: "rgba(15,23,42,0.6)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div style={{ width: "100%", maxWidth: 360, background: "var(--card-bg,#fff)", borderRadius: 18, padding: 28, textAlign: "center" }}>
        <div style={{ fontSize: "2.5rem", marginBottom: 12 }}>⚠️</div>
        <p style={{ fontWeight: 700, marginBottom: 20 }}>{message}</p>
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={onCancel} style={{ flex: 1, padding: 10, borderRadius: 10, border: "1.5px solid var(--border,#e2e8f0)", background: "transparent", fontWeight: 600, cursor: "pointer" }}>Cancel</button>
          <button onClick={onConfirm} disabled={loading} style={{ flex: 1, padding: 10, borderRadius: 10, background: "#ef4444", color: "white", border: "none", fontWeight: 700, cursor: "pointer", opacity: loading ? 0.7 : 1 }}>
            {loading ? "…" : "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CommunityDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(UserContext);
  const { showToast } = useToast();
  const myId = user?._id || localStorage.getItem("userId");

  const [community, setCommunity] = useState(null);
  const [members, setMembers] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("members");

  // Role — use myRole from the community detail response (most reliable), fallback to member list scan
  const myRole = community?.myRole ||
    members.find(m => String(m.user?._id || m.user) === String(myId))?.role ||
    "member";
  const isAdmin = myRole === "admin";
  const isAdminOrCo = isAdmin || myRole === "co-admin";

  // Invite panel
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviting, setInviting] = useState(false);

  // Create session panel
  const [showSession, setShowSession] = useState(false);
  const [sessionForm, setSessionForm] = useState({ course: "", questionCount: 10, timeLimitPerQ: 60, scheduledAt: "" });
  const [creatingSession, setCreatingSession] = useState(false);

  // Edit modal
  const [showEdit, setShowEdit] = useState(false);
  const [editForm, setEditForm] = useState({ name: "", description: "", type: "private" });
  const [editing, setEditing] = useState(false);

  // Delete confirm
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      api.get(`communities/${id}`),
      api.get(`communities/${id}/members`),
      api.get(`communities/${id}/sessions`),
      api.get(`communities/${id}/leaderboard`).catch(() => ({ data: [] })),
    ]).then(([cRes, mRes, sRes, lRes]) => {
      setCommunity(cRes.data);
      setMembers(Array.isArray(mRes.data) ? mRes.data : []);
      setSessions(Array.isArray(sRes.data?.sessions) ? sRes.data.sessions : (Array.isArray(sRes.data) ? sRes.data : []));
      setLeaderboard(Array.isArray(lRes.data) ? lRes.data : []);
      setEditForm({ name: cRes.data.name, description: cRes.data.description || "", type: cRes.data.type });
    }).catch(() => showToast("Failed to load community", "error"))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    try {
      await api.post(`communities/${id}/invite`, { email: inviteEmail.trim() });
      showToast("Invite sent!", "success");
      setInviteEmail("");
      setShowInvite(false);
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to send invite", "error");
    } finally { setInviting(false); }
  };

  const handleKick = async (userId) => {
    try {
      await api.delete(`communities/${id}/members/${userId}`);
      showToast("Member removed", "success");
      setMembers(prev => prev.filter(m => (m.user?._id || m.user) !== userId));
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to kick member", "error");
    }
  };

  const handleCreateSession = async (e) => {
    e.preventDefault();
    setCreatingSession(true);
    const timeLimit = parseInt(sessionForm.timeLimitPerQ) * parseInt(sessionForm.questionCount);
    try {
      const res = await api.post(`communities/${id}/sessions`, {
        course: sessionForm.course,
        questionCount: parseInt(sessionForm.questionCount),
        timeLimit,
        scheduledAt: sessionForm.scheduledAt || undefined,
      });
      showToast("Session created!", "success");
      setShowSession(false);
      setSessionForm({ course: "", questionCount: 10, timeLimitPerQ: 60, scheduledAt: "" });
      setSessions(prev => [res.data, ...prev]);
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to create session", "error");
    } finally { setCreatingSession(false); }
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    setEditing(true);
    try {
      const res = await api.put(`communities/${id}`, editForm);
      setCommunity(res.data);
      showToast("Community updated!", "success");
      setShowEdit(false);
    } catch (err) {
      showToast(err.response?.data?.message || "Update failed", "error");
    } finally { setEditing(false); }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`communities/${id}`);
      showToast("Community deleted", "info");
      navigate("/communities");
    } catch (err) {
      showToast(err.response?.data?.message || "Delete failed", "error");
      setDeleting(false);
    }
  };

  const handleStartSession = async (sessionId) => {
    try {
      await api.post(`communities/${id}/sessions/${sessionId}/start`);
      navigate(`/communities/${id}/session/${sessionId}`);
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to start session", "error");
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: 60, color: "var(--text-muted)" }}>
        <div style={{ fontSize: "2rem", marginBottom: 12 }}>⏳</div>
        Loading community…
      </div>
    );
  }

  if (!community) {
    return (
      <div style={{ textAlign: "center", padding: 60 }}>
        <div style={{ fontSize: "2rem", marginBottom: 12 }}>😕</div>
        <div style={{ fontWeight: 700 }}>Community not found</div>
        <button onClick={() => navigate("/communities")} style={{ marginTop: 16, padding: "10px 20px", borderRadius: 10, background: "linear-gradient(135deg,#10b981,#0ea5e9)", color: "white", border: "none", cursor: "pointer", fontWeight: 700 }}>Back to Communities</button>
      </div>
    );
  }

  const TABS = [
    { id: "members", label: "Members", icon: <Users size={15} /> },
    { id: "sessions", label: "Sessions", icon: <PlayCircle size={15} /> },
    { id: "leaderboard", label: "Leaderboard", icon: <Trophy size={15} /> },
  ];

  return (
    <div style={{ maxWidth: 860, margin: "0 auto", padding: "24px 16px" }}>
      {/* Back */}
      <button onClick={() => navigate("/communities")} style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontWeight: 600, fontSize: "0.85rem", marginBottom: 20, padding: 0 }}>
        <ChevronLeft size={16} /> Communities
      </button>

      {/* Community Header */}
      <div style={{ background: "linear-gradient(135deg,rgba(16,185,129,0.08),rgba(14,165,233,0.08))", border: "1.5px solid rgba(16,185,129,0.2)", borderRadius: 20, padding: "22px 24px", marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <div style={{ width: 54, height: 54, borderRadius: 16, background: "linear-gradient(135deg,#10b981,#0ea5e9)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 900, fontSize: "1.4rem", flexShrink: 0 }}>
              {community.name[0].toUpperCase()}
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <h1 style={{ margin: 0, fontSize: "1.3rem", fontWeight: 800 }}>{community.name}</h1>
                <Chip label={community.type} />
                <Chip label={myRole} />
              </div>
              {community.description && <p style={{ margin: "4px 0 0", fontSize: "0.82rem", color: "var(--text-muted)" }}>{community.description}</p>}
              <div style={{ display: "flex", gap: 12, marginTop: 6, fontSize: "0.78rem", color: "var(--text-muted)" }}>
                <span><Users size={12} style={{ verticalAlign: "middle" }} /> {members.length} members</span>
                <span><BookOpen size={12} style={{ verticalAlign: "middle" }} /> {sessions.length} sessions</span>
              </div>
            </div>
          </div>
          {isAdminOrCo && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {isAdmin && (
                <>
                  <button onClick={() => setShowEdit(true)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 10, border: "1.5px solid var(--border,#e2e8f0)", background: "transparent", fontWeight: 600, fontSize: "0.8rem", cursor: "pointer", color: "var(--text)" }}>
                    <Edit3 size={14} /> Edit
                  </button>
                  <button onClick={() => setShowDelete(true)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 10, border: "1.5px solid #ef4444", background: "transparent", fontWeight: 600, fontSize: "0.8rem", cursor: "pointer", color: "#ef4444" }}>
                    <Trash2 size={14} /> Delete
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 4, marginBottom: 20, background: "var(--card-bg,#f8fafc)", borderRadius: 12, padding: 4, border: "1px solid var(--border,#e2e8f0)" }}>
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "9px 12px", borderRadius: 10, border: "none", cursor: "pointer", fontWeight: 700, fontSize: "0.82rem", transition: "all .2s", background: tab === t.id ? "linear-gradient(135deg,#10b981,#0ea5e9)" : "transparent", color: tab === t.id ? "white" : "var(--text-muted)" }}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Members Tab */}
      {tab === "members" && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>{members.length} Active Members</div>
            {isAdminOrCo && (
              <button onClick={() => setShowInvite(true)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 10, background: "linear-gradient(135deg,#10b981,#0ea5e9)", color: "white", border: "none", fontWeight: 700, fontSize: "0.8rem", cursor: "pointer" }}>
                <UserPlus size={14} /> Invite
              </button>
            )}
          </div>

          {showInvite && (
            <div style={{ background: "var(--card-bg,#fff)", border: "1px solid var(--border,#e2e8f0)", borderRadius: 14, padding: 18, marginBottom: 16 }}>
              <form onSubmit={handleInvite} style={{ display: "flex", gap: 10 }}>
                <input type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="Enter member's email" style={{ ...inputStyle(false), flex: 1 }} />
                <button type="submit" disabled={inviting} style={{ padding: "10px 16px", borderRadius: 10, background: "linear-gradient(135deg,#10b981,#0ea5e9)", color: "white", border: "none", fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>
                  {inviting ? "Sending…" : "Send Invite"}
                </button>
                <button type="button" onClick={() => setShowInvite(false)} style={{ padding: "10px", borderRadius: 10, border: "1.5px solid var(--border)", background: "transparent", cursor: "pointer", color: "var(--text-muted)" }}>✕</button>
              </form>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {members.map((m, i) => {
              const uid = m.user?._id || m.user;
              const isMe = String(uid) === String(myId);
              const isTheAdmin = m.role === "admin";
              return (
                <div key={m._id || i} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 16px", background: "var(--card-bg,#fff)", border: `1px solid ${isMe ? "rgba(16,185,129,0.3)" : "var(--border,#e2e8f0)"}`, borderRadius: 14, flexWrap: "wrap" }}>
                  <div style={{ width: 36, height: 36, borderRadius: "50%", background: `hsl(${((m.user?.name || "U").charCodeAt(0) * 11) % 360},65%,55%)`, display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 800, fontSize: "0.9rem", flexShrink: 0 }}>
                    {(m.user?.name || "U")[0].toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: "0.875rem" }}>{m.user?.name || "Member"} {isMe && <span style={{ fontSize: "0.68rem", color: "#10b981" }}>(You)</span>}</div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{m.user?.category || "—"}</div>
                  </div>
                  <div style={{ display: "flex", gap: 10, alignItems: "center", fontSize: "0.78rem", color: "var(--text-muted)", flexWrap: "wrap" }}>
                    <span>{m.totalSessions || 0} sessions</span>
                    <span>{m.avgAccuracy != null ? `${Math.round(m.avgAccuracy)}% acc` : "—"}</span>
                    <Chip label={m.role || "member"} />
                  </div>
                  {isAdminOrCo && !isMe && !isTheAdmin && (
                    <button onClick={() => handleKick(uid)} title="Kick member" style={{ background: "none", border: "none", cursor: "pointer", color: "#ef4444", display: "flex", alignItems: "center", padding: 4 }}>
                      <UserMinus size={16} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Sessions Tab */}
      {tab === "sessions" && (
        <div>
          {isAdminOrCo && (
            <div style={{ marginBottom: 18 }}>
              <button onClick={() => setShowSession(!showSession)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "9px 16px", borderRadius: 10, background: "linear-gradient(135deg,#10b981,#0ea5e9)", color: "white", border: "none", fontWeight: 700, fontSize: "0.85rem", cursor: "pointer", marginBottom: showSession ? 14 : 0 }}>
                <Plus size={16} /> Create Session
              </button>
              {showSession && (
                <div style={{ background: "var(--card-bg,#fff)", border: "1px solid var(--border,#e2e8f0)", borderRadius: 16, padding: 20 }}>
                  <h3 style={{ margin: "0 0 16px", fontSize: "1rem", fontWeight: 800 }}>New Quiz Session</h3>
                  <form onSubmit={handleCreateSession}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                      <div>
                        <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-muted)", display: "block", marginBottom: 6 }}>Course / Topic *</label>
                        <input type="text" value={sessionForm.course} onChange={e => setSessionForm(f => ({ ...f, course: e.target.value }))} placeholder="e.g. Pharmacology" style={inputStyle(false)} required />
                      </div>
                      <div>
                        <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-muted)", display: "block", marginBottom: 6 }}>Question Count (1–50)</label>
                        <input type="number" min={1} max={50} value={sessionForm.questionCount} onChange={e => setSessionForm(f => ({ ...f, questionCount: e.target.value }))} style={inputStyle(false)} />
                      </div>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                      <div>
                        <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-muted)", display: "block", marginBottom: 6 }}>Time Limit per Question</label>
                        <select value={sessionForm.timeLimitPerQ} onChange={e => setSessionForm(f => ({ ...f, timeLimitPerQ: e.target.value }))} style={{ ...inputStyle(false), cursor: "pointer" }}>
                          <option value={30}>30 seconds</option>
                          <option value={45}>45 seconds</option>
                          <option value={60}>1 minute</option>
                          <option value={120}>2 minutes</option>
                        </select>
                      </div>
                      <div>
                        <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-muted)", display: "block", marginBottom: 6 }}>Scheduled Date/Time (optional)</label>
                        <input type="datetime-local" value={sessionForm.scheduledAt} onChange={e => setSessionForm(f => ({ ...f, scheduledAt: e.target.value }))} style={inputStyle(false)} />
                      </div>
                    </div>
                    <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: 14 }}>
                      Total time limit: {Math.round(sessionForm.timeLimitPerQ * sessionForm.questionCount / 60)} min {sessionForm.timeLimitPerQ * sessionForm.questionCount % 60}s
                    </div>
                    <div style={{ display: "flex", gap: 10 }}>
                      <button type="button" onClick={() => setShowSession(false)} style={{ padding: "10px 16px", borderRadius: 10, border: "1.5px solid var(--border)", background: "transparent", fontWeight: 600, cursor: "pointer" }}>Cancel</button>
                      <button type="submit" disabled={creatingSession} style={{ padding: "10px 20px", borderRadius: 10, background: "linear-gradient(135deg,#10b981,#0ea5e9)", color: "white", border: "none", fontWeight: 700, cursor: "pointer", opacity: creatingSession ? 0.7 : 1 }}>
                        {creatingSession ? "Creating…" : "Create Session"}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {sessions.length === 0 ? (
            <div style={{ textAlign: "center", padding: "50px 20px", color: "var(--text-muted)" }}>
              <div style={{ fontSize: "2.5rem", marginBottom: 10 }}>📋</div>
              <div style={{ fontWeight: 600 }}>No sessions yet</div>
              {isAdminOrCo && <div style={{ fontSize: "0.8rem", marginTop: 6 }}>Create the first quiz session above!</div>}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {sessions.map(s => (
                <div key={s._id} style={{ background: "var(--card-bg,#fff)", border: "1px solid var(--border,#e2e8f0)", borderRadius: 14, padding: "16px 20px", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4, flexWrap: "wrap" }}>
                      <span style={{ fontWeight: 700 }}>{s.course}</span>
                      <Chip label={s.status} />
                    </div>
                    <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", display: "flex", gap: 12, flexWrap: "wrap" }}>
                      <span><BookOpen size={11} style={{ verticalAlign: "middle" }} /> {s.questionCount} questions</span>
                      <span><Clock size={11} style={{ verticalAlign: "middle" }} /> {Math.round(s.timeLimit / 60)}m {s.timeLimit % 60}s</span>
                      {s.scheduledAt && <span>🗓 {new Date(s.scheduledAt).toLocaleString()}</span>}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                    {s.status === "waiting" && isAdminOrCo && (
                      <button onClick={() => handleStartSession(s._id)} style={{ padding: "8px 14px", borderRadius: 10, background: "linear-gradient(135deg,#10b981,#0ea5e9)", color: "white", border: "none", fontWeight: 700, fontSize: "0.8rem", cursor: "pointer" }}>Start</button>
                    )}
                    {s.status === "waiting" && !isAdminOrCo && (
                      <button onClick={() => navigate(`/communities/${id}/session/${s._id}`)} style={{ padding: "8px 14px", borderRadius: 10, border: "1.5px solid var(--border)", background: "transparent", fontWeight: 600, fontSize: "0.8rem", cursor: "pointer" }}>Waiting Room</button>
                    )}
                    {s.status === "active" && (
                      <button onClick={() => navigate(`/communities/${id}/session/${s._id}`)} style={{ padding: "8px 14px", borderRadius: 10, background: "#10b981", color: "white", border: "none", fontWeight: 700, fontSize: "0.8rem", cursor: "pointer" }}>Join Live</button>
                    )}
                    {s.status === "completed" && (
                      <button onClick={() => navigate(`/communities/${id}/session/${s._id}/results`)} style={{ padding: "8px 14px", borderRadius: 10, border: "1.5px solid var(--border)", background: "transparent", fontWeight: 600, fontSize: "0.8rem", cursor: "pointer" }}>Results</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Leaderboard Tab */}
      {tab === "leaderboard" && (
        <div>
          {leaderboard.length === 0 ? (
            <div style={{ textAlign: "center", padding: "50px 20px", color: "var(--text-muted)" }}>
              <div style={{ fontSize: "2.5rem", marginBottom: 10 }}>🏆</div>
              <div style={{ fontWeight: 600 }}>No rankings yet</div>
              <div style={{ fontSize: "0.8rem", marginTop: 6 }}>Complete sessions to build the leaderboard.</div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {leaderboard.map((entry, i) => {
                const medals = ["🥇", "🥈", "🥉"];
                const isMe = String(entry.user?._id || entry.user) === String(myId);
                return (
                  <div key={entry._id || i} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 16px", background: isMe ? "rgba(16,185,129,0.06)" : "var(--card-bg,#fff)", border: `1px solid ${isMe ? "rgba(16,185,129,0.3)" : "var(--border,#e2e8f0)"}`, borderRadius: 14 }}>
                    <div style={{ width: 36, textAlign: "center", fontWeight: 800, fontSize: i < 3 ? "1.3rem" : "0.85rem", color: i < 3 ? undefined : "var(--text-muted)", flexShrink: 0 }}>
                      {i < 3 ? medals[i] : `#${i + 1}`}
                    </div>
                    <div style={{ width: 34, height: 34, borderRadius: "50%", background: `hsl(${((entry.user?.name || "U").charCodeAt(0) * 11) % 360},65%,55%)`, display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 800, fontSize: "0.85rem", flexShrink: 0 }}>
                      {(entry.user?.name || "U")[0].toUpperCase()}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: "0.875rem" }}>{entry.user?.name || "User"} {isMe && <span style={{ fontSize: "0.68rem", color: "#10b981" }}>(You)</span>}</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{entry.totalSessions || 0} sessions played</div>
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div style={{ fontWeight: 800, color: "#10b981", fontSize: "0.95rem" }}>{entry.totalScore || 0} pts</div>
                      <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>{entry.avgAccuracy != null ? `${Math.round(entry.avgAccuracy)}% acc` : "—"}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Edit Modal */}
      {showEdit && (
        <div onClick={e => e.target === e.currentTarget && setShowEdit(false)} style={{ position: "fixed", inset: 0, zIndex: 1500, background: "rgba(15,23,42,0.55)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div style={{ width: "100%", maxWidth: 440, background: "var(--card-bg,#fff)", borderRadius: 20, padding: 28 }}>
            <h2 style={{ margin: "0 0 20px", fontSize: "1.1rem", fontWeight: 800 }}>Edit Community</h2>
            <form onSubmit={handleEdit}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-muted)", display: "block", marginBottom: 6 }}>Name</label>
                <input value={editForm.name} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))} style={inputStyle(false)} required />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-muted)", display: "block", marginBottom: 6 }}>Description</label>
                <textarea value={editForm.description} onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))} rows={3} style={{ ...inputStyle(false), resize: "vertical" }} />
              </div>
              <div style={{ marginBottom: 20 }}>
                <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-muted)", display: "block", marginBottom: 6 }}>Type</label>
                <select value={editForm.type} onChange={e => setEditForm(f => ({ ...f, type: e.target.value }))} style={{ ...inputStyle(false), cursor: "pointer" }}>
                  <option value="private">Private</option>
                  <option value="public">Public</option>
                  <option value="open">Open</option>
                </select>
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <button type="button" onClick={() => setShowEdit(false)} style={{ flex: 1, padding: 10, borderRadius: 10, border: "1.5px solid var(--border)", background: "transparent", fontWeight: 600, cursor: "pointer" }}>Cancel</button>
                <button type="submit" disabled={editing} style={{ flex: 2, padding: 10, borderRadius: 10, background: "linear-gradient(135deg,#10b981,#0ea5e9)", color: "white", border: "none", fontWeight: 700, cursor: "pointer", opacity: editing ? 0.7 : 1 }}>
                  {editing ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {showDelete && (
        <ConfirmModal
          message={`Delete "${community.name}"? This cannot be undone.`}
          onConfirm={handleDelete}
          onCancel={() => setShowDelete(false)}
          loading={deleting}
        />
      )}
    </div>
  );
}
