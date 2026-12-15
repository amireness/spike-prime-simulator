import * as Blockly from 'blockly';

export type Snapshot = ReturnType<typeof Blockly.serialization.workspaces.save>;
type Answers = Record<number, string>;
export interface Room<Result> {
  lesson: number;
  step: number;
  programmer: string;
  self?: string;
  canEdit: boolean;
  roster: { id: string; label: string; online: boolean; answers?: Answers }[];
  answers?: Answers;
  workspace: Snapshot | null;
  revision: number;
  now: number;
  playback?: { num: number; at: number; until: number; workspace: Snapshot };
  result?: Result;
}
const base = import.meta.env.VITE_CLASSROOM_API || new URL('./api/', location.href).href;

/** Use the existing bearer session and classroom endpoints for either role. */
export async function request<T>(token: string, path: string, data?: object): Promise<T> {
  const response = await fetch(new URL(path, base), {
    method: data ? 'POST' : 'GET',
    signal: AbortSignal.timeout(10000),
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw Error('Open Lesson 8 on the classroom server or configure the classroom API.');
  const value = await response.json();
  if (!response.ok) throw Error(value.error);
  return value;
}

/** Serialize writes so Run always uses the revision acknowledged by the server. */
export class SharedWorkspace {
  revision = -1;
  editable = false;
  private pending?: Snapshot;
  private saving?: Promise<void>;
  private timer = 0;

  /** Listen only to local edits. Remote loads run with Blockly events disabled. */
  constructor(
    private workspace: Blockly.WorkspaceSvg,
    private post: (snapshot: Snapshot, revision: number) => Promise<{ revision: number }>,
    private error: (e: Error) => void,
  ) {
    workspace.addChangeListener((event) => {
      if (!event.isUiEvent && this.editable)
        this.queue(Blockly.serialization.workspaces.save(workspace));
    });
  }

  /** Reconcile a poll without overwriting changes still in flight. */
  receive(room: Room<unknown>, fallback: Snapshot) {
    this.editable = room.canEdit;
    if (this.saving || this.pending || room.revision <= this.revision) return;
    Blockly.Events.disable();
    try {
      Blockly.serialization.workspaces.load(room.workspace ?? fallback, this.workspace);
      this.workspace.clearUndo();
      this.revision = room.revision;
    } finally {
      Blockly.Events.enable();
    }
  }

  /** Coalesce rapid field changes into a single revision. */
  queue(snapshot: Snapshot) {
    this.pending = snapshot;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.flush().catch(this.error), 280);
  }

  /** Drain edits made while awaiting an earlier acknowledgement. */
  async flush(): Promise<void> {
    if (this.saving) await this.saving;
    if (!this.pending) return;
    const snapshot = this.pending;
    this.pending = undefined;
    this.saving = this.post(snapshot, this.revision)
      .then((reply) => {
        this.revision = reply.revision;
      })
      .catch((e) => {
        this.revision = -1;
        this.pending = undefined;
        throw e;
      })
      .finally(() => {
        this.saving = undefined;
      });
    await this.saving;
    if (this.pending) await this.flush();
  }
}
