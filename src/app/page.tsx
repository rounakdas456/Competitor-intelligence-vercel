"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Check,
  ChevronRight,
  CirclePlay,
  Eye,
  Film,
  Focus,
  Layers3,
  LoaderCircle,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Target,
} from "lucide-react";
import type {
  StoredCompetitor,
  StrategyInsight,
  ThumbnailInsight,
  YouTubeVideo,
} from "@/lib/types";

type Video = Omit<YouTubeVideo, "views" | "engagement_rate"> & {
  views: number | string;
  engagement_rate: number | string;
};
type Insight = StrategyInsight & {
  created_at: string;
  full_analysis: StrategyInsight;
};
type Chat = { question: string; answer: string };
type Report = {
  channel: StoredCompetitor;
  videos: Video[];
  insight: Insight | null;
  thumbnails: ThumbnailInsight[];
  chats?: Chat[];
};
const tabs = [
  { name: "Brief", icon: BookOpen },
  { name: "Videos", icon: Film },
  { name: "Thumbnails", icon: Focus },
  { name: "Trends", icon: BarChart3 },
  { name: "Analyst", icon: MessageSquare },
] as const;
type Tab = (typeof tabs)[number]["name"];
const compact = (n: number | string) =>
  new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Number(n));
const date = (s: string) =>
  new Date(s).toLocaleDateString("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const strings = (v: unknown) =>
  Array.isArray(v) ? v.filter((s): s is string => typeof s === "string") : [];
async function api<T>(url: string, body?: object): Promise<T> {
  const r = await fetch(
    "/api/" + url,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const data = await r.json().catch(() => ({}));
  if (!r.ok)
    throw new Error(
      data.error || "The server could not complete the request. Please retry.",
    );
  return data;
}
const saved = (handle: string) =>
  api<Report>("insights/" + encodeURIComponent(handle));

function PackagingTone({ tone }: { tone: StrategyInsight["sentiment"] }) {
  if (!tone) return null;
  const segments = (["positive", "neutral", "negative"] as const).map(
    (label) => ({
      label,
      value: Number(tone[label]),
    }),
  );
  const total = segments.reduce((sum, item) => sum + item.value, 0);
  if (
    !Number.isFinite(total) ||
    total <= 0 ||
    segments.some((s) => s.value < 0)
  )
    return null;

  return (
    <section
      className="tone"
      aria-label="Estimated tone of titles and descriptions"
    >
      <h3>Title &amp; description tone</h3>
      <div className="spectrum" aria-hidden="true">
        {segments.map(({ label, value }) => (
          <span key={label} className={label} style={{ flex: value }} />
        ))}
      </div>
      <div className="legend">
        {segments.map(({ label, value }) => (
          <span key={label}>
            <i className={label} />
            {label} {Math.round((value / total) * 100)}%
          </span>
        ))}
      </div>
    </section>
  );
}

export default function Workspace() {
  const [channels, setChannels] = useState<StoredCompetitor[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [handle, setHandle] = useState("");
  const [tab, setTab] = useState<Tab>("Brief");
  const [busy, setBusy] = useState("Opening workspace");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("views");
  const [metric, setMetric] = useState("Views");
  const [videoId, setVideoId] = useState("");
  const [question, setQuestion] = useState("");
  const [database, setDatabase] = useState("Checking");
  const [checking, setChecking] = useState(false);
  const runLock = useRef(false);
  const handleInput = useRef<HTMLInputElement>(null);
  function show(data: Report) {
    setReport(data);
    setTab("Brief");
    setQuestion("");
    setQuery("");
    setVideoId(
      data.videos.slice().sort((a, b) => Number(b.views) - Number(a.views))[0]
        ?.video_id || "",
    );
  }
  async function refreshHealth() {
    setChecking(true);
    try {
      const d = await api<{ database: string }>("health");
      setDatabase(d.database === "ready" ? "Connected" : "Unavailable");
    } catch {
      setDatabase("Unavailable");
    } finally {
      setChecking(false);
    }
  }
  useEffect(() => {
    let active = true;
    void refreshHealth();
    (async () => {
      const { competitors } = await api<{ competitors: StoredCompetitor[] }>(
        "competitors",
      );
      if (!active) return;
      setChannels(competitors);
      if (competitors[0]) {
        const r = await saved(competitors[0].handle);
        if (active) show(r);
      }
    })()
      .catch((e) => active && setError(e.message))
      .finally(() => active && setBusy(""));
    return () => {
      active = false;
    };
  }, []);
  async function run(label: string, job: () => Promise<void>) {
    if (runLock.current || busy) return;
    runLock.current = true;
    setBusy(label);
    setError("");
    try {
      await job();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed.");
    } finally {
      runLock.current = false;
      setBusy("");
    }
  }
  function scan(value: string) {
    if (!value.trim()) {
      handleInput.current?.focus();
      return;
    }
    void run("Analyzing channel", async () => {
      const data = await api<Report>("analyze", { handle: value.trim() });
      show(data);
      setHandle("");
      setChannels((list) => [
        data.channel,
        ...list.filter((c) => c.id !== data.channel.id),
      ]);
    });
  }
  const videos = report?.videos || [];
  const ranked = [...videos].sort((a, b) => Number(b.views) - Number(a.views));
  const chosen = videos.find((v) => v.video_id === videoId);
  const thumb = report?.thumbnails.find((t) => t.video_id === videoId);
  const insight = report?.insight?.full_analysis;
  const responses = strings(insight?.recommended_response);
  const observations = strings(insight?.strategic_insights);
  const visible = videos
    .filter((v) => v.title.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) =>
      sort === "date"
        ? Date.parse(b.published_at) - Date.parse(a.published_at)
        : Number(b[sort as "views" | "engagement_rate"]) -
          Number(a[sort as "views" | "engagement_rate"]),
    );
  const chronological = [...videos].sort(
    (a, b) => Date.parse(a.published_at) - Date.parse(b.published_at),
  );
  const counts = new Map<string, number>();
  chronological.forEach((v) => {
    const d = new Date(v.published_at);
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    const k = d.toISOString().slice(0, 10);
    counts.set(k, (counts.get(k) || 0) + 1);
  });
  const chart =
    metric === "Uploads / week"
      ? Array.from(counts, ([label, value]) => ({ label, value }))
      : chronological.map((v) => ({
          label: v.title,
          value: Number(metric === "Views" ? v.views : v.engagement_rate),
        }));
  const maximum = Math.max(...chart.map((i) => i.value), 1);
  function ask(q: string) {
    if (!report || !q.trim()) return;
    void run("Reading report", async () => {
      const { answer } = await api<{ answer: string }>("chat", {
        handle: report.channel.handle,
        question: q,
      });
      setReport({
        ...report,
        chats: [{ question: q, answer }, ...(report.chats || [])],
      });
      setQuestion("");
    });
  }
  return (
    <main className="shell">
      <aside>
        <div className="brand">
          <Layers3 size={24} /> Competitor IQ
        </div>
        <div className="sideTitle">Workspace</div>
        <nav aria-label="Report views">
          {tabs.map(({ name, icon: Icon }) => (
            <button
              key={name}
              aria-pressed={tab === name}
              className={tab === name ? "active" : ""}
              disabled={!report}
              onClick={() => setTab(name)}
            >
              <Icon size={17} />
              {name}
            </button>
          ))}
        </nav>
        <div className="sideTitle row">
          Tracked channels{" "}
          <button
            className="add"
            title="Add a channel"
            aria-label="Add a channel"
            onClick={() => handleInput.current?.focus()}
          >
            <Plus size={15} />
          </button>
        </div>
        <div className="watchlist">
          {channels.map((c) => (
            <button
              disabled={!!busy}
              className={report?.channel.id === c.id ? "selected" : ""}
              aria-pressed={report?.channel.id === c.id}
              key={c.id}
              onClick={() =>
                run("Opening report", async () => show(await saved(c.handle)))
              }
            >
              {c.thumbnail_url && <img src={c.thumbnail_url} alt="" />}
              {c.title || c.handle}
            </button>
          ))}
        </div>
        <button
          className="connection"
          disabled={checking}
          onClick={refreshHealth}
          title="Refresh database status"
        >
          <span className={database === "Connected" ? "dot green" : "dot"} />
          Database · {checking ? "Checking" : database}
          <RefreshCw size={13} />
        </button>
      </aside>
      <section className="canvas">
        <header>
          <div className="crumb">
            Workspace <ChevronRight size={14} />{" "}
            <strong>Channel intelligence</strong>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              scan(handle);
            }}
          >
            <Search size={16} />
            <input
              ref={handleInput}
              aria-label="YouTube channel handle"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="YouTube @handle"
              maxLength={100}
              required
            />
            <button disabled={!!busy}>
              Analyze <ArrowRight size={14} />
            </button>
          </form>
        </header>
        {busy && (
          <div role="status" className="notice">
            <LoaderCircle size={15} className="spin" />
            {busy}…
          </div>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {!report ? (
          <section className="empty">
            <Focus size={36} />
            <h1>Channel intelligence</h1>
            <p>
              {busy
                ? "Opening your saved research…"
                : "Enter a YouTube handle above to create a report."}
            </p>
          </section>
        ) : (
          <>
            <div className="heading">
              <div>
                <div className="overline">Channel dossier</div>
                <h1>{report.channel.title || report.channel.handle}</h1>
                <div className="meta">
                  {report.channel.handle}
                  {report.insight && (
                    <time dateTime={report.insight.created_at}>
                      {date(report.insight.created_at)}
                    </time>
                  )}
                </div>
              </div>
              <button
                className="outline"
                aria-label="Refresh report"
                title="Refresh report"
                disabled={!!busy}
                onClick={() => scan(report.channel.handle)}
              >
                <RefreshCw size={15} />
                <span>Refresh report</span>
              </button>
            </div>
            <div className="stats">
              {[
                [
                  Eye,
                  "Views across uploads",
                  compact(videos.reduce((s, v) => s + Number(v.views), 0)),
                ],
                [
                  Activity,
                  "Average engagement",
                  (
                    videos.reduce((s, v) => s + Number(v.engagement_rate), 0) /
                    (videos.length || 1)
                  ).toFixed(2) + "%",
                ],
                [CirclePlay, "Videos in report", videos.length],
                [Focus, "Thumbnails analyzed", report.thumbnails.length],
              ].map(([I, label, value]) => {
                const Icon = I as typeof Eye;
                return (
                  <div key={String(label)}>
                    <label>
                      <Icon size={15} />
                      {String(label)}
                    </label>
                    <b>{String(value)}</b>
                  </div>
                );
              })}
            </div>
            <div className="sectionHead">
              <h2>
                {
                  {
                    Brief: "Strategy brief",
                    Videos: "Video library",
                    Thumbnails: "Thumbnail inspector",
                    Trends: "Performance trends",
                    Analyst: "Ask the analyst",
                  }[tab]
                }
              </h2>
              {tab === "Brief" && (
                <span className="stamp">
                  <Check size={13} />
                  Saved report
                </span>
              )}
            </div>
            {tab === "Brief" && (
              <>
                <div className="briefGrid">
                  <article className="reading">
                    <div className="overline">
                      <Sparkles size={14} /> Analyst summary
                    </div>
                    <h3>{insight?.content_theme || "No summary available"}</h3>
                    <p>{insight?.strategy_summary}</p>
                    {responses.length > 0 && (
                      <div className="takeaway">
                        <Target size={18} />
                        <div>
                          <b>Competitive response</b>
                          <ul>
                            {responses.map((x) => (
                              <li key={x}>{x}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </article>
                  <section className="topVideo">
                    {ranked[0] && (
                      <>
                        <a
                          href={ranked[0].video_url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <img
                            src={ranked[0].thumbnail_url || undefined}
                            alt={ranked[0].title}
                          />
                        </a>
                        <div className="overline">
                          Most viewed in this report
                        </div>
                        <h3>{ranked[0].title}</h3>
                        <span className="meta">
                          {compact(ranked[0].views)} views
                        </span>
                        <button
                          className="textbtn"
                          onClick={() => {
                            setVideoId(ranked[0].video_id);
                            setTab("Thumbnails");
                          }}
                        >
                          Inspect thumbnail <ArrowRight size={14} />
                        </button>
                      </>
                    )}
                  </section>
                </div>
                <h2>Strategic signals</h2>
                {observations.length > 0 && (
                  <ol className="signals">
                    {observations.map((item, i) => (
                      <li key={i}>
                        <span aria-hidden="true">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        {item}
                      </li>
                    ))}
                  </ol>
                )}
                {[
                  ["Performance drivers", insight?.virality_reason],
                  ["Audience & motivation", insight?.audience_type],
                  ["Emotional hook", insight?.emotional_hook],
                  ["Positioning", insight?.positioning_strategy],
                  ["Upload cadence", insight?.upload_consistency],
                  ["Creator branding", insight?.creator_branding],
                  ["Marketing angle", insight?.marketing_angle],
                  [
                    "Storytelling patterns",
                    strings(insight?.storytelling_patterns).join(" "),
                  ],
                ]
                  .filter((x) => x[1])
                  .map(([k, v], i) => (
                    <details key={k} open={i === 0}>
                      <summary>
                        {k}
                        <ArrowDownRight size={15} />
                      </summary>
                      <p>{v}</p>
                    </details>
                  ))}
                <PackagingTone tone={insight?.sentiment} />
              </>
            )}
            {tab === "Videos" && (
              <>
                <div className="toolbar">
                  <input
                    aria-label="Filter videos"
                    placeholder="Filter by title"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <select
                    aria-label="Sort videos"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="views">Most viewed</option>
                    <option value="date">Newest first</option>
                    <option value="engagement_rate">Highest engagement</option>
                  </select>
                </div>
                {visible.map((v) => (
                  <a
                    className="videoRow"
                    href={v.video_url}
                    target="_blank"
                    rel="noreferrer"
                    key={v.video_id}
                  >
                    <img src={v.thumbnail_url || undefined} alt="" />
                    <div>
                      <strong>{v.title}</strong>
                      <small>
                        {date(v.published_at)} · {compact(v.likes)} likes ·{" "}
                        {compact(v.comments)} comments
                      </small>
                    </div>
                    <span>
                      {compact(v.views)} views
                      <br />
                      {Number(v.engagement_rate).toFixed(2)}% eng.
                    </span>
                    <ArrowUpRight size={16} />
                  </a>
                ))}
                {!visible.length && <p>No videos match this title.</p>}
              </>
            )}
            {tab === "Thumbnails" && chosen && (
              <>
                <select
                  aria-label="Select thumbnail"
                  value={videoId}
                  onChange={(e) => setVideoId(e.target.value)}
                >
                  {ranked.map((v) => (
                    <option key={v.video_id} value={v.video_id}>
                      {v.title}
                    </option>
                  ))}
                </select>
                <div className="inspect">
                  <div>
                    <img
                      src={chosen.thumbnail_url || undefined}
                      alt={chosen.title}
                    />
                    <h3>{chosen.title}</h3>
                    <button
                      className="action"
                      disabled={!!busy}
                      onClick={() =>
                        run("Inspecting thumbnail", async () => {
                          const d = await api<{
                            thumbnails: ThumbnailInsight[];
                          }>("thumbnails", {
                            handle: report.channel.handle,
                            videoId,
                            limit: 1,
                            refresh: true,
                          });
                          setReport({ ...report, thumbnails: d.thumbnails });
                        })
                      }
                    >
                      <Focus size={16} />
                      {thumb ? "Refresh inspection" : "Inspect image"}
                    </button>
                  </div>
                  <div>
                    {thumb ? (
                      [
                        ["Visual hook", thumb.visual_hook],
                        ["Packaging", thumb.thumbnail_strategy],
                        ["Text overlay", thumb.text_overlay],
                        ["Emotional cue", thumb.emotion_signal],
                        ["Test next", thumb.improvement_idea],
                      ].map(([k, v]) => (
                        <section key={k}>
                          <h4>{k}</h4>
                          <p>{v}</p>
                        </section>
                      ))
                    ) : (
                      <p>
                        Inspect this image to see its visual hook and a
                        suggested thumbnail test.
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}
            {tab === "Trends" && (
              <>
                <div className="toolbar">
                  <select
                    aria-label="Trend metric"
                    value={metric}
                    onChange={(e) => setMetric(e.target.value)}
                  >
                    {["Views", "Engagement (%)", "Uploads / week"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  <span className="meta">
                    {metric === "Uploads / week"
                      ? "Week beginning Monday"
                      : "By upload, oldest first"}
                  </span>
                </div>
                <div className="bars">
                  {chart.map((c, i) => (
                    <div key={i}>
                      <span>{c.label}</span>
                      <div>
                        <i style={{ width: (100 * c.value) / maximum + "%" }} />
                      </div>
                      <b>
                        {compact(c.value)}
                        {metric.startsWith("Engagement") ? "%" : ""}
                      </b>
                    </div>
                  ))}
                </div>
              </>
            )}
            {tab === "Analyst" && (
              <>
                <form
                  className="ask"
                  onSubmit={(e) => {
                    e.preventDefault();
                    ask(question);
                  }}
                >
                  <label htmlFor="question">
                    Question about {report.channel.title}
                  </label>
                  <small id="chat-visibility">
                    Questions and replies are visible to everyone with access to
                    this site.
                  </small>
                  <textarea
                    id="question"
                    aria-describedby="chat-visibility"
                    maxLength={1200}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Which format should we test next?"
                  />
                  <button
                    className="action"
                    disabled={!!busy || !question.trim()}
                  >
                    <Send size={15} />
                    Ask analyst
                  </button>
                </form>
                {!report.chats?.length && (
                  <button
                    className="textbtn"
                    disabled={!!busy}
                    onClick={() =>
                      ask("Which content format should we test and why?")
                    }
                  >
                    Which content format should we test?{" "}
                    <ArrowRight size={14} />
                  </button>
                )}
                {report.chats?.map((c, i) => (
                  <article className="exchange" key={i}>
                    <h3>{c.question}</h3>
                    <p>{c.answer}</p>
                  </article>
                ))}
              </>
            )}
          </>
        )}
      </section>
    </main>
  );
}
