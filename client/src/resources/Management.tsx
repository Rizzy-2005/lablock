import { useEffect, useRef, useState, type FormEvent } from "react";
import { Plus, Pencil, Wrench, CircleCheck, Trash2, X } from "lucide-react";
import {
  categories,
  maxSpecifications,
  metadata,
  statusChange,
  save,
  useResources,
  type Resource,
} from "./api";
import { Badge, Feedback, Identity } from "./Catalogue";
import { Link } from "react-router";
import { ApiError } from "../api";

type Task =
  | { type: "create"; item?: undefined }
  | { type: "edit" | "status"; item: Resource };

function ResourceFields({ item }: { item?: Resource }) {
  const [rows, setRows] = useState(
    () => item?.specifications.map((_, index) => index) ?? [],
  );
  const next = useRef(rows.length);
  return (
    <>
      <label>
        Resource name
        <input name="name" defaultValue={item?.name} maxLength={100} required />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          Category
          <select name="category" defaultValue={item?.category ?? ""} required>
            <option value="" disabled>
              Select category
            </option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Location
          <input
            name="location"
            defaultValue={item?.location}
            required
            maxLength={120}
          />
        </label>
      </div>
      <label>
        Description
        <textarea
          name="description"
          rows={3}
          defaultValue={item?.description}
          required
          maxLength={1500}
        />
      </label>
      <fieldset className="min-w-0 space-y-3">
        <legend className="font-semibold">Specifications</legend>
        {rows.map((key, index) => (
          <div className="flex items-end gap-2" key={key}>
            <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
              <label>
                Label {index + 1}
                <input
                  name="label"
                  defaultValue={item?.specifications[key]?.label}
                  required
                  maxLength={50}
                  placeholder="Memory"
                />
              </label>
              <label>
                Value {index + 1}
                <input
                  name="value"
                  defaultValue={item?.specifications[key]?.value}
                  required
                  maxLength={200}
                  placeholder="64 GB"
                />
              </label>
            </div>
            <button
              type="button"
              aria-label={"Remove specification " + (index + 1)}
              className="icon-button"
              onClick={() => setRows(rows.filter((k) => k !== key))}
            >
              <Trash2 size={18} />
            </button>
          </div>
        ))}
        <button
          type="button"
          className="action"
          disabled={rows.length >= maxSpecifications}
          onClick={() => setRows([...rows, next.current++])}
        >
          <Plus size={18} />
          Add specification ({rows.length}/{maxSpecifications})
        </button>
      </fieldset>
    </>
  );
}

function ResourceDialog({
  task,
  close,
  done,
}: {
  task: Task;
  close: () => void;
  done: (message: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const { item, type } = task;
  const restoring = item?.operationalStatus === "maintenance";
  const title =
    type === "create"
      ? "Add resource"
      : type === "edit"
        ? "Edit resource"
        : restoring
          ? "Restore operation"
          : "Start maintenance";
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const parsed =
      type === "status"
        ? statusChange.safeParse(
            restoring
              ? { operationalStatus: "operational" }
              : {
                  operationalStatus: "maintenance",
                  maintenanceReason: form.get("reason"),
                },
          )
        : metadata.safeParse({
            name: form.get("name"),
            location: form.get("location"),
            category: form.get("category"),
            description: form.get("description"),
            specifications: form
              .getAll("label")
              .map((label, i) => ({ label, value: form.getAll("value")[i] })),
          });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(issue.path.join(" ") + ": " + issue.message);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { resource } = await save(parsed.data, item?.id);
      done(
        resource.name +
          (type === "create"
            ? " was added."
            : type === "edit"
              ? " was updated."
              : restoring
                ? " is now operational."
                : " is now under maintenance."),
      );
    } catch (err) {
      setBlocked(
        err instanceof ApiError && err.code === "RESOURCE_HAS_RESERVATIONS",
      );
      setError(
        err instanceof Error ? err.message : "Save failed. Please try again.",
      );
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="form-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      className="m-auto max-h-[92dvh] w-[min(92vw,40rem)] rounded-2xl bg-white text-ink shadow-xl"
    >
      <form
        onSubmit={submit}
        className="space-y-5 p-5 [overflow-wrap:anywhere] sm:p-7"
        aria-busy={busy}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="form-title">{title}</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Close"
            disabled={busy}
            onClick={close}
          >
            <X size={20} />
          </button>
        </div>
        {type === "status" ? (
          <>
            <p>
              Confirm that <strong>{item.name}</strong> should{" "}
              {restoring
                ? "return to operation. The maintenance reason will be cleared."
                : "be placed under maintenance."}
            </p>
            {!restoring && (
              <label>
                Maintenance reason
                <textarea name="reason" rows={3} maxLength={400} required />
              </label>
            )}
          </>
        ) : (
          <ResourceFields item={item} />
        )}
        {error && <p role="alert">{error}</p>}
        {blocked && item && (
          <Link
            className="action"
            to={"/admin/reservations?resourceId=" + item.id}
          >
            View reservations for {item.name}
          </Link>
        )}
        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-5">
          <button
            type="button"
            disabled={busy}
            className="secondary"
            onClick={close}
          >
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {busy
              ? "Saving…"
              : type === "edit"
                ? "Save changes"
                : type === "status"
                  ? "Confirm change"
                  : title}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function Management() {
  const [task, setTask] = useState<Task | null>(null);
  const [notice, setNotice] = useState("");
  const query = useResources();
  function actions(item: Resource) {
    const restore = item.operationalStatus === "maintenance";
    return (
      <div className="flex flex-wrap gap-x-4">
        <button
          className="action"
          aria-label={"Edit " + item.name}
          onClick={() => setTask({ type: "edit", item })}
        >
          <Pencil size={16} />
          Edit
        </button>
        <button
          className="action"
          aria-label={
            (restore ? "Restore " : "Start maintenance for ") + item.name
          }
          onClick={() => setTask({ type: "status", item })}
        >
          {restore ? <CircleCheck size={16} /> : <Wrench size={16} />}
          {restore ? "Restore" : "Maintenance"}
        </button>
      </div>
    );
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1>Manage resources</h1>
        <button
          className="primary gap-2"
          onClick={() => setTask({ type: "create" })}
        >
          <Plus size={18} />
          Add resource
        </button>
      </div>
      {notice && (
        <p
          role="status"
          className="rounded-xl bg-emerald-50 p-4 text-emerald-900"
        >
          {notice}
        </p>
      )}
      <Feedback query={query} />
      {query.items &&
        (query.items.length ? (
          <>
            <div className="panel hidden lg:block">
              <table className="w-full table-fixed text-left text-sm">
                <caption className="sr-only">Resource management</caption>
                <thead className="text-slate-600">
                  <tr>
                    <th className="w-[32%]">Resource</th>
                    <th>Location</th>
                    <th>Condition</th>
                    <th className="w-[26%]">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {query.items.map((item) => (
                    <tr key={item.id} className="border-t border-slate-100">
                      <td>
                        <Identity item={item} />
                      </td>
                      <td>{item.location}</td>
                      <td>
                        <Badge item={item} />
                      </td>
                      <td>{actions(item)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid gap-4 lg:hidden">
              {query.items.map((item) => (
                <article key={item.id} className="panel min-w-0 space-y-3 p-5">
                  <Identity item={item} />
                  <p>{item.location}</p>
                  <Badge item={item} />
                  {actions(item)}
                </article>
              ))}
            </div>
          </>
        ) : (
          <p className="panel p-6">
            Add your first resource to start the catalogue.
          </p>
        ))}
      {task && (
        <ResourceDialog
          task={task}
          close={() => setTask(null)}
          done={(message) => {
            setTask(null);
            setNotice(message);
            query.retry();
          }}
        />
      )}
    </>
  );
}
