import React, { useEffect, useState } from "react";
import { api } from "./api";

export const NewProject: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && progress === null && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose, progress]);

  const pick = (f: File) => {
    if (progress !== null) return;
    setError("");
    setFile(f);
    setTitle((value) => value && value !== file?.name.replace(/\.[^.]+$/, "") ? value : f.name.replace(/\.[^.]+$/, ""));
  };

  const create = async () => {
    if (!file) return;
    setError("");
    setProgress(0);
    try {
      const { slug } = await api.upload(file, setProgress, "/api/upload", { canvas: "youtube", mode: "graphics", title: title.trim() });
      if (slug) location.hash = `#/p/${slug}`;
    } catch (e) {
      setError(String((e as Error).message));
      setProgress(null);
    }
  };

  const size = file ? `${(file.size / 1e9 >= 1 ? (file.size / 1e9).toFixed(1) + " GB" : Math.round(file.size / 1e6) + " MB")}` : "";
  return (
    <div className="modal-back" onClick={(e) => e.target === e.currentTarget && progress === null && onClose()}>
      <div className="modal" role="dialog" aria-label="YouTube graphics">
        <h2>YouTube graphics</h2>
        <label className="field">
          <span>Name</span>
          <input autoFocus value={title} placeholder="How the Claude Code team does code review" onChange={(e) => setTitle(e.target.value)} />
        </label>
        <p className="muted">Start with a finished 16:9 SDR video (Rec. 709). Add timed graphics over your cut and keep the original sound mix.</p>
        <label
          className={`drop small ${over ? "over" : ""} ${file ? "has" : ""}`}
          onDragOver={(e) => (e.preventDefault(), setOver(true))}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            if (e.dataTransfer.files[0]) pick(e.dataTransfer.files[0]);
          }}
        >
          <input type="file" accept="video/*" hidden onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} />
          {file ? (
            <span>
              {file.name} <span className="muted">· {size}</span>
            </span>
          ) : (
            <span>Drop your finished cut here, or click to choose it</span>
          )}
        </label>
        {progress !== null && (
          <div className="progress">
            <div style={{ width: `${Math.round(progress * 100)}%` }} />
            <span>{progress < 1 ? `Uploading ${Math.round(progress * 100)}%` : "Starting the import…"}</span>
          </div>
        )}
        {error && <p className="error small">{error}</p>}
        <div className="row">
          <button onClick={onClose} disabled={progress !== null}>
            Cancel
          </button>
          <button className="primary" onClick={create} disabled={!file || progress !== null}>
            Import finished cut
          </button>
        </div>
      </div>
    </div>
  );
};
