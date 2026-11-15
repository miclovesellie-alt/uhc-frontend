import React, { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api/api";
import { useToast } from "../components/Toast";
import { io } from "socket.io-client";
import BASE_URL from "../utils/config";
import { Users, Trophy } from "lucide-react";

function fisherYates(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function TimerArc({ timeLeft, totalTime }) {
  const pct = totalTime > 0 ? timeLeft / totalTime : 0;
  const isLow = pct < 0.25;
  const isMid = pct < 0.5;
  const color = isLow ? "#ef4444" : isMid ? "#f59e0b" : "#10b981";

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{
        width: 72, height: 72, borderRadius: "50%",
        background: `conic-gradient(${color} ${pct * 360}deg, rgba(0,0,0,0.08) 0deg)`,
        display: "flex", alignItems: "center", justifyContent: "center",
        boxShadow: `0 0 20px ${color}44`,
        transition: "background 0.5s",
      }}>
        <div style={{ width: 54, height: 54, borderRadius: "50%", background: "var(--card-bg,#fff)", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
          <span style={{ fontWeight: 900, fontSize: "1.1rem", color, lineHeight: 1 }}>{timeLeft}</span>
          <span style={{ fontSize: "0.55rem", color: "var(--text-muted)", fontWeight: 600 }}>sec</span>
        </div>
      </div>
    </div>
  );
}

export default function CommunityQuiz() {
  const { communityId, sessionId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const myId = localStorage.getItem("userId");

  const [status, setStatus] = useState("loading"); // loading | waiting | active | completed | error
  const [session, setSession] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentQ, setCurrentQ] = useState(0);
  const [answers, setAnswers] = useState([]); // [{questionId, selectedIndex, correct, timeTaken}]
  const [selected, setSelected] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [totalTimePerQ, setTotalTimePerQ] = useState(60);
  const [onlineMembers, setOnlineMembers] = useState([]);
  const [liveLeaderboard, setLiveLeaderboard] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [isAdminOrCo, setIsAdminOrCo] = useState(false);
  const [starting, setStarting] = useState(false);

  const socketRef = useRef(null);
  const timerRef = useRef(null);
  const qStartTime = useRef(Date.now());

  // Submit answers
  const submitAnswers = useCallback(async (ans) => {
    if (submitting || submitted) return;
    setSubmitting(true);
    try {
      await api.post(`communities/${communityId}/sessions/${sessionId}/submit`, { answers: ans });
      setSubmitted(true);
      navigate(`/communities/${communityId}/session/${sessionId}/results`);
    } catch (err) {
      showToast("Failed to submit answers", "error");
      setSubmitting(false);
    }
  }, [communityId, sessionId, submitting, submitted, navigate, showToast]);

  // Advance to next question or submit
  const advanceQuestion = useCallback((finalAnswers) => {
    clearInterval(timerRef.current);
    if (currentQ + 1 >= questions.length) {
      submitAnswers(finalAnswers);
    } else {
      setCurrentQ(q => q + 1);
      setSelected(null);
      qStartTime.current = Date.now();
    }
  }, [currentQ, questions.length, submitAnswers]);

  // Handle answer selection
  const handleSelect = useCallback((idx) => {
    if (selected !== null || submitting) return;
    setSelected(idx);
    clearInterval(timerRef.current);
    const timeTaken = Math.round((Date.now() - qStartTime.current) / 1000);
    const q = questions[currentQ];
    const correct = idx === q.correctIndex;
    const newAnswers = [...answers, { questionId: q._id || String(currentQ), selectedIndex: idx, correct, timeTaken }];
    setAnswers(newAnswers);
    setTimeout(() => advanceQuestion(newAnswers), 500);
  }, [selected, submitting, questions, currentQ, answers, advanceQuestion]);

  // Timer for each question
  useEffect(() => {
    if (status !== "active" || selected !== null) return;
    setTimeLeft(totalTimePerQ);
    qStartTime.current = Date.now();
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          // Time out — record as unanswered
          const timeTaken = totalTimePerQ;
          const q = questions[currentQ];
          const newAnswers = [...answers, { questionId: q?._id || String(currentQ), selectedIndex: -1, correct: false, timeTaken }];
          setAnswers(newAnswers);
          setSelected(-1);
          setTimeout(() => advanceQuestion(newAnswers), 400);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [currentQ, status]); // eslint-disable-line react-hooks/exhaustive-deps

  // Socket setup
  useEffect(() => {
    const socket = io(BASE_URL, { transports: ["websocket"] });
    socketRef.current = socket;

    socket.emit("community:join", { communityId, userId: myId });

    socket.on("community:online", (members) => setOnlineMembers(members || []));
    socket.on("community:member:joined", (member) => setOnlineMembers(prev => [...prev.filter(m => m.userId !== member.userId), member]));
    socket.on("community:member:left", (member) => setOnlineMembers(prev => prev.filter(m => m.userId !== member.userId)));

    socket.on("community:session:start", (data) => {
      if (data.questions) {
        setQuestions(fisherYates(data.questions));
        setTotalTimePerQ(data.timePerQuestion || 60);
        setStatus("active");
        setCurrentQ(0);
        setAnswers([]);
        setSelected(null);
      }
    });

    socket.on("community:session:result", (data) => {
      setLiveLeaderboard(Array.isArray(data) ? data : []);
    });

    return () => socket.disconnect();
  }, [communityId, myId]);

  // Fetch session on mount
  useEffect(() => {
    api.get(`communities/${communityId}/sessions/${sessionId}`)
      .then(res => {
        const s = res.data?.session ?? res.data;
        setSession(s);
        const perQ = s.timeLimit && s.questionCount ? Math.round(s.timeLimit / s.questionCount) : 60;
        setTotalTimePerQ(perQ);
        if (s.status === "completed") {
          navigate(`/communities/${communityId}/session/${sessionId}/results`);
        } else if (s.status === "active") {
          // Fetch questions
          api.get(`communities/${communityId}/sessions/${sessionId}/questions`)
            .then(qRes => {
              setQuestions(fisherYates(qRes.data || []));
              setStatus("active");
            })
            .catch(() => setStatus("active"));
        } else {
          setStatus("waiting");
        }
        // Check if user is admin/co-admin
        api.get(`communities/${communityId}`)
          .then(cRes => {
            const me = cRes.data?.members?.find(m => (m.user?._id || m.user) === myId);
            setIsAdminOrCo(me?.role === "admin" || me?.role === "co-admin");
          }).catch(() => {});
      })
      .catch(() => setStatus("error"));
  }, [communityId, sessionId, myId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleStart = async () => {
    setStarting(true);
    try {
      await api.post(`communities/${communityId}/sessions/${sessionId}/start`);
      showToast("Quiz started!", "success");
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to start quiz", "error");
      setStarting(false);
    }
  };

  if (status === "loading") {
    return (
      <div style={{ textAlign: "center", padding: 60, color: "var(--text-muted)" }}>
        <div style={{ fontSize: "2rem", marginBottom: 12 }}>⏳</div>
        Loading session…
      </div>
    );
  }

  if (status === "error") {
    return (
      <div style={{ textAlign: "center", padding: 60 }}>
        <div style={{ fontSize: "2rem", marginBottom: 12 }}>😕</div>
        <div style={{ fontWeight: 700, marginBottom: 16 }}>Session not found</div>
        <button onClick={() => navigate(`/communities/${communityId}`)} style={{ padding: "10px 20px", borderRadius: 10, background: "linear-gradient(135deg,#10b981,#0ea5e9)", color: "white", border: "none", cursor: "pointer", fontWeight: 700 }}>Back to Community</button>
      </div>
    );
  }

  // ── Waiting Room ──
  if (status === "waiting") {
    return (
      <div style={{ maxWidth: 600, margin: "0 auto", padding: "24px 16px" }}>
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ fontSize: "3rem", marginBottom: 12 }}>🎯</div>
          <h1 style={{ fontSize: "1.6rem", fontWeight: 800, margin: "0 0 8px" }}>Waiting Room</h1>
          <p style={{ color: "var(--text-muted)", margin: 0 }}>{session?.course}</p>
        </div>

        <div style={{ background: "var(--card-bg,#fff)", border: "1px solid var(--border,#e2e8f0)", borderRadius: 18, padding: 24, marginBottom: 20, textAlign: "center" }}>
          <div style={{ fontSize: "3rem", marginBottom: 12, animation: "spin 3s linear infinite" }}>⌛</div>
          <div style={{ fontWeight: 700, fontSize: "1rem", marginBottom: 6 }}>Waiting for admin to start…</div>
          <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>The quiz will begin as soon as the admin hits Start</div>
          <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
        </div>

        {/* Online Members */}
        <div style={{ background: "var(--card-bg,#fff)", border: "1px solid var(--border,#e2e8f0)", borderRadius: 18, padding: 20, marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, fontWeight: 700, fontSize: "0.9rem" }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#10b981" }} />
            <Users size={16} /> {onlineMembers.length} Online Now
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {onlineMembers.map((m, i) => (
              <div key={m.userId || i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 12px", background: "rgba(16,185,129,0.08)", borderRadius: 99, border: "1px solid rgba(16,185,129,0.2)" }}>
                <div style={{ width: 24, height: 24, borderRadius: "50%", background: `hsl(${((m.name || "U").charCodeAt(0) * 11) % 360},65%,55%)`, display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: "0.65rem", fontWeight: 800 }}>
                  {(m.name || "U")[0].toUpperCase()}
                </div>
                <span style={{ fontSize: "0.78rem", fontWeight: 600 }}>{m.name || "Member"}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Session Info */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 20 }}>
          {[
            { label: "Questions", value: session?.questionCount || "—" },
            { label: "Total Time", value: session?.timeLimit ? `${Math.round(session.timeLimit / 60)}m ${session.timeLimit % 60}s` : "—" },
          ].map(stat => (
            <div key={stat.label} style={{ background: "var(--card-bg,#fff)", border: "1px solid var(--border,#e2e8f0)", borderRadius: 14, padding: "14px 16px", textAlign: "center" }}>
              <div style={{ fontSize: "1.3rem", fontWeight: 900, color: "#10b981" }}>{stat.value}</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: 2 }}>{stat.label}</div>
            </div>
          ))}
        </div>

        {isAdminOrCo && (
          <button onClick={handleStart} disabled={starting} style={{ width: "100%", padding: "14px", borderRadius: 14, background: "linear-gradient(135deg,#10b981,#0ea5e9)", color: "white", border: "none", fontWeight: 800, fontSize: "1rem", cursor: "pointer", opacity: starting ? 0.7 : 1, boxShadow: "0 6px 20px rgba(16,185,129,0.35)" }}>
            {starting ? "Starting…" : "🚀 Start Quiz"}
          </button>
        )}
      </div>
    );
  }

  // ── Active Quiz ──
  if (status === "active") {
    const q = questions[currentQ];
    if (!q) {
      return <div style={{ textAlign: "center", padding: 60 }}>⏳ Loading question…</div>;
    }
    const OPTIONS = ["A", "B", "C", "D"];
    const optionsArr = q.options || q.choices || [];
    const progress = (currentQ / questions.length) * 100;
    const timerPct = timeLeft / totalTimePerQ;
    const timerColor = timerPct < 0.25 ? "#ef4444" : timerPct < 0.5 ? "#f59e0b" : "#10b981";

    return (
      <div style={{ maxWidth: 900, margin: "0 auto", padding: "16px", display: "grid", gridTemplateColumns: "1fr 260px", gap: 16, alignItems: "start" }}>
        {/* Quiz Column */}
        <div>
          {/* Progress bar */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: 6 }}>
              <span>Question {currentQ + 1} of {questions.length}</span>
              <span style={{ color: timerColor, fontWeight: 700 }}>{timeLeft}s left</span>
            </div>
            <div style={{ height: 6, background: "var(--border,#e2e8f0)", borderRadius: 99, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${progress}%`, background: "linear-gradient(90deg,#10b981,#0ea5e9)", borderRadius: 99, transition: "width .3s" }} />
            </div>
          </div>

          {/* Timer + Question Card */}
          <div style={{ background: "linear-gradient(135deg,rgba(16,185,129,0.06),rgba(14,165,233,0.06))", border: "1.5px solid rgba(16,185,129,0.2)", borderRadius: 20, padding: 24, marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#10b981", marginBottom: 10, letterSpacing: ".5px" }}>QUESTION {currentQ + 1}</div>
                <p style={{ fontSize: "1.05rem", fontWeight: 700, lineHeight: 1.5, margin: 0 }}>{q.question || q.text}</p>
              </div>
              <TimerArc timeLeft={timeLeft} totalTime={totalTimePerQ} />
            </div>
          </div>

          {/* Options */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {optionsArr.map((opt, idx) => {
              const isSelected = selected === idx;
              const isCorrect = isSelected && idx === q.correctIndex;
              const isWrong = isSelected && idx !== q.correctIndex;
              let bg = "var(--card-bg,#fff)";
              let border = "var(--border,#e2e8f0)";
              let color = "var(--text)";
              if (isCorrect) { bg = "rgba(16,185,129,0.12)"; border = "#10b981"; color = "#065f46"; }
              if (isWrong)   { bg = "rgba(239,68,68,0.10)";  border = "#ef4444"; color = "#7f1d1d"; }
              if (selected === -1 && idx === q.correctIndex) { bg = "rgba(16,185,129,0.08)"; border = "#10b981"; }

              return (
                <button
                  key={idx}
                  onClick={() => handleSelect(idx)}
                  disabled={selected !== null}
                  style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 18px", borderRadius: 14, border: `1.5px solid ${border}`, background: bg, color, textAlign: "left", cursor: selected !== null ? "default" : "pointer", transition: "all .2s", fontWeight: isSelected ? 700 : 500, fontSize: "0.9rem" }}
                >
                  <span style={{ width: 32, height: 32, borderRadius: 10, background: isSelected ? border : "rgba(100,116,139,0.1)", color: isSelected ? "white" : "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: "0.85rem", flexShrink: 0 }}>
                    {OPTIONS[idx]}
                  </span>
                  <span>{typeof opt === "string" ? opt : opt.text || opt}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Leaderboard Sidebar */}
        <div style={{ position: "sticky", top: 16 }}>
          <div style={{ background: "var(--card-bg,#fff)", border: "1px solid var(--border,#e2e8f0)", borderRadius: 18, padding: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, fontWeight: 700, fontSize: "0.85rem" }}>
              <Trophy size={16} color="#f59e0b" /> Live Rankings
            </div>
            {liveLeaderboard.length === 0 ? (
              <div style={{ textAlign: "center", padding: "20px 0", color: "var(--text-muted)", fontSize: "0.8rem" }}>Standings update live…</div>
            ) : (
              liveLeaderboard.map((entry, i) => {
                const medals = ["🥇", "🥈", "🥉"];
                const isMe = entry.userId === myId;
                return (
                  <div key={entry.userId || i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 10, background: isMe ? "rgba(16,185,129,0.08)" : "transparent", marginBottom: 4 }}>
                    <span style={{ fontSize: i < 3 ? "1rem" : "0.75rem", fontWeight: 700, minWidth: 24, textAlign: "center", color: i >= 3 ? "var(--text-muted)" : undefined }}>
                      {i < 3 ? medals[i] : `#${i + 1}`}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: "0.78rem", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{entry.name} {isMe && <span style={{ color: "#10b981" }}>✓</span>}</div>
                      <div style={{ fontSize: "0.68rem", color: "var(--text-muted)" }}>{entry.completed ? "✅ Done" : `Q${(entry.currentQ || 0) + 1}`}</div>
                    </div>
                    <span style={{ fontWeight: 800, fontSize: "0.85rem", color: "#10b981", flexShrink: 0 }}>{entry.score || 0}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
