import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Trash2 } from "lucide-react";
import { supabase } from "./data/repository";

type KahootRoom = {
  room_id: string;
  title: string;
  topic: string | null;
  share_code: string;
  status: "waiting" | "active" | "finished";
  created_at: string;
  host_id: string;
  host_email: string | null;
};

const errorText = (error: unknown) => error instanceof Error ? error.message : "Could not load Kahoot rooms.";
const createdLabel = (value: string) => new Date(value).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

export default function AdminKahootRooms({ setNotice }: { setNotice: (notice: string) => void }) {
  const [rooms, setRooms] = useState<KahootRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadRooms = useCallback(async () => {
    if (!supabase) {
      setError("Kahoot room management is unavailable in this environment.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const { data, error: rpcError } = await supabase.rpc("list_admin_kahoot_rooms");
      if (rpcError) throw new Error(rpcError.message);
      setRooms(Array.isArray(data) ? data as KahootRoom[] : []);
    } catch (loadError) {
      setError(errorText(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadRooms(); }, [loadRooms]);

  const deleteRoom = async (room: KahootRoom) => {
    if (!supabase || deletingId) return;
    const owner = room.host_email || `account ${room.host_id.slice(0, 8)}`;
    const confirmed = window.confirm(`Permanently delete “${room.title}” (${room.status}) hosted by ${owner}? This also removes its questions, players, and answers.`);
    if (!confirmed) return;
    setDeletingId(room.room_id);
    setError("");
    try {
      const { error: rpcError } = await supabase.rpc("delete_kahoot_room", { p_room_id: room.room_id });
      if (rpcError) throw new Error(rpcError.message);
      setRooms((current) => current.filter((item) => item.room_id !== room.room_id));
      setNotice(`Deleted Kahoot room “${room.title}”.`);
    } catch (deleteError) {
      setError(errorText(deleteError));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="card card-pad kahoot-admin-card" aria-labelledby="kahoot-admin-heading">
      <div className="card-header">
        <span className="section-label" id="kahoot-admin-heading">Casebook Kahoot rooms</span>
        <button className="small-admin-action" type="button" onClick={() => void loadRooms()} disabled={loading || Boolean(deletingId)}>
          <RefreshCw size={14} /> {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>
      <p className="field-hint">Review rooms created by users. Deleting a room permanently removes its questions, players, and answers.</p>
      {error && <div className="connection-error" role="alert">{error}</div>}
      {loading && rooms.length === 0 && <p className="field-hint">Loading Kahoot rooms…</p>}
      {!loading && !error && rooms.length === 0 && <p className="field-hint">No Kahoot rooms have been created.</p>}
      {rooms.length > 0 && <div className="kahoot-admin-list">
        {rooms.map((room) => (
          <article className="kahoot-admin-room" key={room.room_id}>
            <div className="kahoot-admin-room-main">
              <div className="kahoot-admin-room-title">{room.title}</div>
              <div className="kahoot-admin-room-meta">{room.topic || "No topic"} · Hosted by {room.host_email || `account ${room.host_id.slice(0, 8)}`}</div>
              <div className="kahoot-admin-room-meta">Code <code>{room.share_code}</code> · {room.status} · {createdLabel(room.created_at)}</div>
            </div>
            <button className="small-danger" type="button" onClick={() => void deleteRoom(room)} disabled={Boolean(deletingId)} aria-label={`Delete ${room.title}`}>
              <Trash2 size={14} /> {deletingId === room.room_id ? "Deleting…" : "Delete room"}
            </button>
          </article>
        ))}
      </div>}
    </section>
  );
}
