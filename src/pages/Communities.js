import React, { useState, useEffect, useContext } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/api";
import { UserContext } from "../context/UserContext";
import { useToast } from "../components/Toast";
import { Plus, X, Users, ChevronRight, Clock, Mail } from "lucide-react";

const BADGE_COLORS = {
  private: { bg: "rgba(239,68,68,0.12)", color: "#ef4444" },
  public:  { bg: "rgba(16,185,129,0.12)", color: "#10b981" },
  open:    { bg: "rgba(14,165,233,0.12)", color: "#0ea5e9" },
};

const ROLE_COLORS = {
  admin:     { bg: "rgba(245,158,11,0.12)", color: "#f59e0b" },
  "co-admin":{ bg: "rgba(139,92,246,0.12)", color: "#8b5cf6" },
  member:    { bg: "rgba(100,116,139,0.12)", color: "#64748b" },
};

function Badge({ label, colors }) {
  return (
    <span style={{
      fontSize: "0.68rem", fontWeight: 700, padding: "2px 10px",
      borderRadius: 99, background: colors.bg, color: colors.color,
      textTransform: "capitalize",
    }}>{label}</span>
  );
}

function SkeletonCard() {
  return (
    <div style={{
      background: "var(--card-bg, #fff)", border: "1px solid var(--border, #e2e8f0)",
      borderRadius: 16, padding: 20, animation: "pulse 1.5s ease-in-out infinite",
    }}>
      {[80, 50, 60].map((w, i) => (
        <div key={i} style={{
          height: 14, background: "#e2e8f0", borderRadius: 8,
          width: `${w}%`, marginBottom: 10,
        }} />
      ))}
      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:.5}}`}</style>
    </div>
  );
}

export default function Communities() {
  const navigate = useNavigate();
  const { user } = useContext(UserContext);
  const { showToast } = useToast();

  const [tab, setTab] = useState("mine");
  const [communities, setCommunities] = useState([]);
  const [invites, setInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [invLoading, setInvLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  // Create form state
  const [form, setForm] = useState({ name: "", description: "", type: "private" });
  const [creating, setCreating] = useState(false);
  const [formErr, setFormErr] = useState("");

  const fetchMine = () => {
    setLoading(true);
    api.get("communities")
      .then(r => setCommunities(Array.isArray(r.data) ? r.data : []))
      .catch(() => showToast("Failed to load communities", "error"))
      .finally(() => setLoading(false));
  };

  const fetchInvites = () => {
    setInvLoading(true);
    api.get("communities/invites/pending")
      .then(r => setInvites(Array.isArray(r.data) ? r.data : []))
      .catch(() => {})
      .finally(() => setInvLoading(false));
  };

  useEffect(() => { fetchMine(); fetchInvites(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { setFormErr("Community name is required"); return; }
    setCreating(true); setFormErr("");
    try {
      const res = await api.post("communities", form);
      showToast("Community created!", "success");
      setShowCreate(false);
      setForm({ name: "", description: "", type: "private" });
      navigate(`/communities/${res.data._id}`);
    } catch (err) {
      setFormErr(err.response?.data?.message || "Failed to create community");
    } finally { setCreating(false); }
  };

  const handleRespond = async (memberId, accept) => {
    try {
      await api.post(`communities/${memberId}/respond`, { accept });
      showToast(accept ? "Invite accepted!" : "Invite declined", accept ? "success" : "info");
      setInvites(prev => prev.filter(i => i._id !== memberId));
      if (accept) fetchMine();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to respond", "error");
    }
  };

  const TYPE_OPTIONS = [
    { value: "private", label: "Private", desc: "Invite-only. Only members you invite can join." },
    { value: "public",  label: "Public",  desc: "Discoverable. Anyone can request to join." },
    { value: "open",    label: "Open",    desc: "Open to all. Anyone can join immediately." },
  ];

  return (
    <div style={{ maxWidth: 800, margin: "0 auto", padding: "24px 16px" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24, flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ fontSize: "1.6rem", fontWeight: 800, margin: 0 }}>Communities</h1>
          <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", marginTop: 4 }}>
            Study together, compete together
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          style={{
            display: "flex", alignItems: "center", gap: 7,
            padding: "10px 18px", borderRadius: 12,
            background: "linear-gradient(135deg, #10b981, #0ea5e9)",
            color: "white", border: "none", fontWeight: 700,
            fontSize: "0.875rem", cursor: "pointer",
            boxShadow: "0 4px 14px rgba(16,185,129,0.3)",
          }}
        >
          <Plus size={16} /> Create Community
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 4, marginBottom: 20, background: "var(--card-bg,#f8fafc)", borderRadius: 12, padding: 4, border: "1px solid var(--border,#e2e8f0)" }}>
        {[{ id: "mine", label: "My Communities" }, { id: "invites", label: `Pending Invites${invites.length ? ` (${invites.length})` : ""}` }].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            flex: 1, padding: "9px 12px", borderRadius: 10, border: "none", cursor: "pointer",
            fontWeight: 700, fontSize: "0.85rem", transition: "all .2s",
            background: tab === t.id ? "linear-gradient(135deg,#10b981,#0ea5e9)" : "transparent",
            color: tab === t.id ? "white" : "var(--text-muted)",
            boxShadow: tab === t.id ? "0 2px 8px rgba(16,185,129,0.25)" : "none",
          }}>{t.label}</button>
        ))}
      </div>

      {/* My Communities Tab */}
      {tab === "mine" && (
        loading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {[1,2,3].map(i => <SkeletonCard key={i} />)}
          </div>
        ) : communities.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 20px", color: "var(--text-muted)" }}>
            <div style={{ fontSize: "3rem", marginBottom: 12 }}>🏘️</div>
            <div style={{ fontWeight: 700, fontSize: "1rem", marginBottom: 6 }}>No communities yet</div>
            <div style={{ fontSize: "0.85rem" }}>Create one or wait for an invite to get started.</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {communities.map(c => (
              <CommunityCard key={c._id} community={c} onOpen={() => navigate(`/communities/${c._id}`)} />
            ))}
          </div>
        )
      )}

      {/* Invites Tab */}
      {tab === "invites" && (
        invLoading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {[1,2].map(i => <SkeletonCard key={i} />)}
          </div>
        ) : invites.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 20px", color: "var(--text-muted)" }}>
            <div style={{ fontSize: "3rem", marginBottom: 12 }}>📭</div>
            <div style={{ fontWeight: 700, fontSize: "1rem", marginBottom: 6 }}>No pending invites</div>
            <div style={{ fontSize: "0.85rem" }}>You'll be notified when someone invites you.</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {invites.map(inv => (
              <InviteCard key={inv._id} invite={inv} onRespond={handleRespond} />
            ))}
          </div>
        )
      )}

      {/* Create Community Modal */}
      {showCreate && (
        <div
          onClick={e => e.target === e.currentTarget && setShowCreate(false)}
          style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(15,23,42,0.55)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
        >
          <div style={{ width: "100%", maxWidth: 480, background: "var(--card-bg,#fff)", borderRadius: 20, padding: 28, boxShadow: "0 20px 60px rgba(0,0,0,0.2)", animation: "fadeInUp .25s ease" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 800 }}>Create Community</h2>
                <p style={{ margin: "4px 0 0", fontSize: "0.78rem", color: "var(--text-muted)" }}>Build your study group</p>
              </div>
              <button onClick={() => setShowCreate(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center" }}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, marginBottom: 6, color: "var(--text-muted)" }}>Community Name *</label>
                <input
                  type="text" value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. NMC Prep Squad"
                  style={{ width: "100%", boxSizing: "border-box", padding: "10px 14px", borderRadius: 10, border: "1.5px solid var(--border,#e2e8f0)", background: "var(--bg-input,#f8fafc)", fontSize: "0.875rem", outline: "none", color: "var(--text)" }}
                  onFocus={e => e.target.style.borderColor = "#10b981"}
                  onBlur={e => e.target.style.borderColor = "var(--border,#e2e8f0)"}
                />
              </div>
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, marginBottom: 6, color: "var(--text-muted)" }}>Description (optional)</label>
                <textarea
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  placeholder="What's this community about?"
                  rows={3}
                  style={{ width: "100%", boxSizing: "border-box", padding: "10px 14px", borderRadius: 10, border: "1.5px solid var(--border,#e2e8f0)", background: "var(--bg-input,#f8fafc)", fontSize: "0.875rem", outline: "none", color: "var(--text)", resize: "vertical" }}
                  onFocus={e => e.target.style.borderColor = "#10b981"}
                  onBlur={e => e.target.style.borderColor = "var(--border,#e2e8f0)"}
                />
              </div>
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, marginBottom: 8, color: "var(--text-muted)" }}>Community Type</label>
                {TYPE_OPTIONS.map(opt => (
                  <label key={opt.value} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 12px", borderRadius: 10, border: `1.5px solid ${form.type === opt.value ? "#10b981" : "var(--border,#e2e8f0)"}`, marginBottom: 8, cursor: "pointer", background: form.type === opt.value ? "rgba(16,185,129,0.06)" : "transparent", transition: "all .2s" }}>
                    <input type="radio" name="type" value={opt.value} checked={form.type === opt.value} onChange={() => setForm(f => ({ ...f, type: opt.value }))} style={{ marginTop: 2, accentColor: "#10b981" }} />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: "0.85rem" }}>{opt.label}</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: 2 }}>{opt.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
              {formErr && <div style={{ color: "#ef4444", fontSize: "0.8rem", marginBottom: 12, padding: "8px 12px", background: "rgba(239,68,68,0.08)", borderRadius: 8 }}>{formErr}</div>}
              <div style={{ display: "flex", gap: 10 }}>
                <button type="button" onClick={() => setShowCreate(false)} style={{ flex: 1, padding: "11px", borderRadius: 10, border: "1.5px solid var(--border,#e2e8f0)", background: "transparent", color: "var(--text)", fontWeight: 600, cursor: "pointer" }}>Cancel</button>
                <button type="submit" disabled={creating} style={{ flex: 2, padding: "11px", borderRadius: 10, background: "linear-gradient(135deg,#10b981,#0ea5e9)", color: "white", border: "none", fontWeight: 700, cursor: "pointer", opacity: creating ? 0.7 : 1 }}>
                  {creating ? "Creating…" : "Create Community"}
                </button>
              </div>
            </form>
            <style>{`@keyframes fadeInUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}`}</style>
          </div>
        </div>
      )}
    </div>
  );
}

function CommunityCard({ community, onOpen }) {
  const c = community.community || community;
  const member = community.memberInfo || community;
  const typeColors = BADGE_COLORS[c.type] || BADGE_COLORS.private;
  const roleColors = ROLE_COLORS[member.role] || ROLE_COLORS.member;

  return (
    <div style={{
      background: "var(--card-bg,#fff)", border: "1px solid var(--border,#e2e8f0)",
      borderRadius: 16, padding: "18px 20px",
      display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap",
      boxShadow: "0 2px 8px rgba(0,0,0,0.04)", transition: "box-shadow .2s",
    }}
      onMouseEnter={e => e.currentTarget.style.boxShadow = "0 6px 20px rgba(0,0,0,0.08)"}
      onMouseLeave={e => e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.04)"}
    >
      {/* Avatar */}
      <div style={{ width: 48, height: 48, borderRadius: 14, background: "linear-gradient(135deg,#10b981,#0ea5e9)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 800, fontSize: "1.2rem", flexShrink: 0 }}>
        {(c.name || "C")[0].toUpperCase()}
      </div>
      {/* Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
          <span style={{ fontWeight: 800, fontSize: "0.95rem" }}>{c.name}</span>
          <Badge label={c.type} colors={typeColors} />
          <Badge label={member.role || "member"} colors={roleColors} />
        </div>
        <div style={{ display: "flex", gap: 14, fontSize: "0.78rem", color: "var(--text-muted)", flexWrap: "wrap" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 4 }}><Users size={12} /> {c.memberCount || 0} members</span>
          {c.lastSession && <span style={{ display: "flex", alignItems: "center", gap: 4 }}><Clock size={12} /> {new Date(c.lastSession).toLocaleDateString()}</span>}
        </div>
      </div>
      {/* Open */}
      <button onClick={onOpen} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", borderRadius: 10, background: "linear-gradient(135deg,#10b981,#0ea5e9)", color: "white", border: "none", fontWeight: 700, fontSize: "0.8rem", cursor: "pointer", flexShrink: 0 }}>
        Open <ChevronRight size={14} />
      </button>
    </div>
  );
}

function InviteCard({ invite, onRespond }) {
  const [responding, setResponding] = useState(null);
  const c = invite.community || invite;
  const invitedBy = invite.invitedBy;

  const respond = async (accept) => {
    setResponding(accept ? "accept" : "decline");
    await onRespond(invite._id, accept);
    setResponding(null);
  };

  return (
    <div style={{ background: "var(--card-bg,#fff)", border: "1px solid var(--border,#e2e8f0)", borderRadius: 16, padding: "18px 20px", display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
      <div style={{ width: 48, height: 48, borderRadius: 14, background: "linear-gradient(135deg,#4255ff,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 800, fontSize: "1.2rem", flexShrink: 0 }}>
        {(c.name || "C")[0].toUpperCase()}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 800, fontSize: "0.95rem", marginBottom: 4 }}>{c.name}</div>
        <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 4 }}>
          <Mail size={12} />
          Invited by {invitedBy?.name || "someone"}
          {c.type && <Badge label={c.type} colors={BADGE_COLORS[c.type] || BADGE_COLORS.private} />}
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
        <button onClick={() => respond(false)} disabled={!!responding} style={{ padding: "8px 14px", borderRadius: 10, border: "1.5px solid var(--border,#e2e8f0)", background: "transparent", color: "var(--text)", fontWeight: 600, fontSize: "0.8rem", cursor: "pointer", opacity: responding ? 0.6 : 1 }}>
          {responding === "decline" ? "…" : "Decline"}
        </button>
        <button onClick={() => respond(true)} disabled={!!responding} style={{ padding: "8px 14px", borderRadius: 10, background: "linear-gradient(135deg,#10b981,#0ea5e9)", color: "white", border: "none", fontWeight: 700, fontSize: "0.8rem", cursor: "pointer", opacity: responding ? 0.6 : 1 }}>
          {responding === "accept" ? "…" : "Accept"}
        </button>
      </div>
    </div>
  );
}
