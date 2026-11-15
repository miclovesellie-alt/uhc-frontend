import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api/api";
import { useToast } from "../components/Toast";
import { ArrowLeft, Trophy, CheckCircle, XCircle, Clock, Target } from "lucide-react";

const medals = ["🥇", "🥈", "🥉"];

function StatCard({ icon, label, value, color }) {
  return (
    <div style={{
      background: "var(--card-bg,#fff)", border: "1px solid var(--border,#e2e8f0)",
      borderRadius: 14, padding: "16px 20px", flex: 1, minWidth: 120,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
        <span style={{ color }}>{icon}</span>
        <span style={{ fontSize: ".72rem", fontWeight: 700, color: "var(--text-muted,#64748b)", textTransform: "uppercase", letterSpacing: ".05em" }}>{label}</span>
      </div>
      <div style={{ fontSize: "1.5rem", fontWeight: 900, color: color || "var(--text,#1e293b)" }}>{value}</div>
    </div>
  );
}

export default function CommunityResults() {
  const { communityId, sessionId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [session, setSession] = useState(null);
  const [results, setResults] = useState([]);
  const [myResult, setMyResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reviewOpen, setReviewOpen] = useState(false);

  const myId = localStorage.getItem("userId");

  useEffect(() => {
    const fetchResults = async () => {
      try {
        const [sessionRes, resultsRes] = await Promise.all([
          api.get(`communities/${communityId}/sessions/${sessionId}`),
          api.get(`communities/${communityId}/sessions/${sessionId}/results`),
        ]);
        setSession(sessionRes.data?.session ?? sessionRes.data);
        const rawResults = resultsRes.data;
        const r = Array.isArray(rawResults) ? rawResults : (rawResults?.results || []);
        setResults(r);
        setMyResult(r.find(x => x.user?._id === myId || x.user === myId) || null);
      } catch {
        showToast("Failed to load results", "error");
      } finally {
        setLoading(false);
      }
    };
    fetchResults();
  }, [communityId, sessionId]); // eslint-disable-line react-hooks/exhaustive-deps

  const myRank = myResult ? results.findIndex(r => (r.user?._id || r.user) === myId) + 1 : null;
  const formatTime = (s) => s >= 60 ? `${Math.floor(s/60)}m ${s%60}s` : `${s}s`;

  if (loading) {
    return (
      <div style={{ maxWidth: 700, margin: "0 auto", padding: "40px 16px", textAlign: "center" }}>
        <div style={{ fontSize: "2rem", marginBottom: 12 }}>⏳</div>
        <div style={{ color: "var(--text-muted,#64748b)" }}>Loading results…</div>
      </div>
    );
  }

  if (!session) {
    return (
      <div style={{ maxWidth: 700, margin: "0 auto", padding: "40px 16px", textAlign: "center" }}>
        <div style={{ fontSize: "2rem", marginBottom: 12 }}>❌</div>
        <div style={{ color: "var(--text-muted,#64748b)" }}>Session not found</div>
        <button onClick={() => navigate(`/communities/${communityId}`)} style={{
          marginTop: 16, padding: "10px 20px", borderRadius: 10, border: "none",
          background: "#4255ff", color: "white", fontWeight: 700, cursor: "pointer",
        }}>Back to Community</button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 700, margin: "0 auto", padding: "24px 16px" }}>
      {/* Header */}
      <button onClick={() => navigate(`/communities/${communityId}`)} style={{
        display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 20,
        background: "none", border: "none", cursor: "pointer",
        color: "var(--text-muted,#64748b)", fontWeight: 600, fontSize: ".85rem", padding: 0,
      }}>
        <ArrowLeft size={16} /> Back to Community
      </button>

      {/* Hero banner */}
      <div style={{
        background: "linear-gradient(135deg,#4255ff,#8b5cf6)",
        borderRadius: 20, padding: "28px 24px", marginBottom: 20, color: "white", textAlign: "center",
      }}>
        <div style={{ fontSize: "2.5rem", marginBottom: 8 }}>🏆</div>
        <h1 style={{ margin: "0 0 4px", fontSize: "1.4rem", fontWeight: 900 }}>Session Complete!</h1>
        <div style={{ opacity: .85, fontSize: ".85rem" }}>
          {session.course} · {session.questionCount} questions · {formatTime(session.timeLimit)}
        </div>
        {session.endedAt && (
          <div style={{ opacity: .7, fontSize: ".75rem", marginTop: 4 }}>
            {new Date(session.endedAt).toLocaleString()}
          </div>
        )}
      </div>

      {/* My personal result */}
      {myResult ? (
        <div style={{
          background: "var(--card-bg,#fff)", border: "2px solid #4255ff",
          borderRadius: 18, padding: "20px", marginBottom: 20,
        }}>
          <div style={{ fontWeight: 800, fontSize: "1rem", marginBottom: 16, color: "#4255ff" }}>
            📊 Your Result
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <StatCard icon={<Trophy size={18} />} label="Score" value={myResult.score} color="#4255ff" />
            <StatCard icon={<Target size={18} />} label="Accuracy" value={`${Math.round(myResult.accuracy)}%`} color="#10b981" />
            <StatCard icon={<Clock size={18} />} label="Time" value={formatTime(Math.round(myResult.timeTaken || 0))} color="#f59e0b" />
            {myRank && (
              <StatCard
                icon={<span style={{ fontSize: "1.1rem" }}>{myRank <= 3 ? medals[myRank-1] : `#${myRank}`}</span>}
                label="Rank"
                value={myRank <= 3 ? medals[myRank-1] : `#${myRank}`}
                color="#8b5cf6"
              />
            )}
          </div>
        </div>
      ) : (
        <div style={{
          background: "var(--card-bg,#fff)", border: "1px solid var(--border,#e2e8f0)",
          borderRadius: 14, padding: "16px 20px", marginBottom: 20,
          color: "var(--text-muted,#64748b)", fontSize: ".85rem", textAlign: "center",
        }}>
          You didn't participate in this session
        </div>
      )}

      {/* Community leaderboard for this session */}
      <div style={{
        background: "var(--card-bg,#fff)", border: "1px solid var(--border,#e2e8f0)",
        borderRadius: 18, padding: "20px", marginBottom: 20,
      }}>
        <div style={{ fontWeight: 800, fontSize: "1rem", marginBottom: 16, color: "var(--text,#1e293b)" }}>
          🏅 Session Leaderboard
        </div>
        {results.length === 0 ? (
          <div style={{ textAlign: "center", padding: "20px 0", color: "var(--text-muted,#64748b)", fontSize: ".85rem" }}>
            No results yet
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {results.map((r, i) => {
              const uid = r.user?._id || r.user;
              const isMe = uid === myId;
              return (
                <div key={r._id} style={{
                  display: "flex", alignItems: "center", gap: 12,
                  padding: "12px 14px", borderRadius: 12,
                  background: isMe ? "rgba(66,85,255,0.07)" : "var(--bg,#f8fafc)",
                  border: isMe ? "1.5px solid rgba(66,85,255,0.3)" : "1px solid var(--border,#e2e8f0)",
                }}>
                  <div style={{
                    width: 28, textAlign: "center", fontWeight: 800,
                    fontSize: i < 3 ? "1.1rem" : ".8rem",
                    color: i >= 3 ? "var(--text-muted,#64748b)" : undefined,
                  }}>
                    {i < 3 ? medals[i] : `#${i+1}`}
                  </div>

                  {/* Avatar */}
                  <div style={{
                    width: 34, height: 34, borderRadius: "50%", flexShrink: 0,
                    background: `hsl(${((r.user?.name || "U").charCodeAt(0) * 11) % 360},65%,55%)`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    color: "white", fontWeight: 800, fontSize: ".85rem",
                  }}>
                    {(r.user?.name || "?")[0]?.toUpperCase()}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: ".875rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {r.user?.name || "Unknown"} {isMe && <span style={{ color: "#4255ff", fontSize: ".7rem" }}>(You)</span>}
                    </div>
                    <div style={{ fontSize: ".7rem", color: "var(--text-muted,#64748b)" }}>
                      {r.user?.category} · {formatTime(Math.round(r.timeTaken || 0))}
                    </div>
                  </div>

                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: "1rem", color: i === 0 ? "#f59e0b" : "var(--text,#1e293b)" }}>
                      {r.score}
                    </div>
                    <div style={{ fontSize: ".7rem", color: "var(--text-muted,#64748b)" }}>
                      {Math.round(r.accuracy)}% acc
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Answer Review */}
      {myResult && session.questions && (
        <div style={{
          background: "var(--card-bg,#fff)", border: "1px solid var(--border,#e2e8f0)",
          borderRadius: 18, padding: "20px", marginBottom: 20,
        }}>
          <button
            onClick={() => setReviewOpen(v => !v)}
            style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              width: "100%", background: "none", border: "none", cursor: "pointer", padding: 0,
            }}>
            <span style={{ fontWeight: 800, fontSize: "1rem", color: "var(--text,#1e293b)" }}>
              📝 Review Answers
            </span>
            <span style={{ color: "var(--text-muted,#64748b)", fontSize: ".85rem" }}>
              {reviewOpen ? "Hide ▲" : "Show ▼"}
            </span>
          </button>

          {reviewOpen && (
            <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 14 }}>
              {session.questions.map((q, qi) => {
                const myAnswer = myResult.answers?.find(a => a.questionId === (q._id || String(qi)));
                const isCorrect = myAnswer?.correct;
                const selectedIdx = myAnswer?.selectedIndex;
                const correctIdx = q.answer; // server includes answer in result view

                return (
                  <div key={qi} style={{
                    borderRadius: 12, border: `1.5px solid ${isCorrect ? "#10b981" : "#ef4444"}`,
                    padding: "14px 16px", background: isCorrect ? "rgba(16,185,129,0.04)" : "rgba(239,68,68,0.04)",
                  }}>
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 10 }}>
                      {isCorrect
                        ? <CheckCircle size={16} style={{ color: "#10b981", flexShrink: 0, marginTop: 2 }} />
                        : <XCircle size={16} style={{ color: "#ef4444", flexShrink: 0, marginTop: 2 }} />
                      }
                      <div style={{ fontWeight: 700, fontSize: ".875rem", color: "var(--text,#1e293b)" }}>
                        Q{qi+1}. {q.question}
                      </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingLeft: 24 }}>
                      {q.options?.map((opt, oi) => {
                        const isCorrectOpt = oi === correctIdx;
                        const isMyOpt = oi === selectedIdx;
                        let bg = "transparent", border = "1px solid var(--border,#e2e8f0)", color = "var(--text,#1e293b)";
                        if (isCorrectOpt) { bg = "rgba(16,185,129,0.1)"; border = "1px solid #10b981"; color = "#065f46"; }
                        if (isMyOpt && !isCorrect) { bg = "rgba(239,68,68,0.1)"; border = "1px solid #ef4444"; color = "#7f1d1d"; }
                        return (
                          <div key={oi} style={{
                            padding: "7px 12px", borderRadius: 8, fontSize: ".82rem", fontWeight: isCorrectOpt || isMyOpt ? 700 : 400,
                            background: bg, border, color,
                          }}>
                            {String.fromCharCode(65+oi)}. {opt}
                            {isCorrectOpt && <span style={{ marginLeft: 8, fontSize: ".7rem" }}>✓ Correct</span>}
                            {isMyOpt && !isCorrect && <span style={{ marginLeft: 8, fontSize: ".7rem" }}>✗ Your answer</span>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <button onClick={() => navigate(`/communities/${communityId}`)} style={{
          flex: 1, padding: "13px", borderRadius: 12, border: "none", cursor: "pointer",
          background: "linear-gradient(135deg,#4255ff,#8b5cf6)", color: "white", fontWeight: 800, fontSize: ".95rem",
        }}>
          Back to Community
        </button>
        <button onClick={() => navigate("/communities")} style={{
          flex: 1, padding: "13px", borderRadius: 12, border: "1.5px solid var(--border,#e2e8f0)",
          background: "transparent", color: "var(--text,#1e293b)", fontWeight: 700, fontSize: ".95rem", cursor: "pointer",
        }}>
          All Communities
        </button>
      </div>
    </div>
  );
}
