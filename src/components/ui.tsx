import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { LoaderCircle, Search, TriangleAlert, X } from 'lucide-react';

// ---------------------------------------------------------------------
// Botones
// ---------------------------------------------------------------------
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const VARIANTS: Record<Variant, string> = {
  // Primario invertido: blanco con texto negro, como el logo.
  primary: 'bg-ink text-ground hover:bg-white active:bg-ink/85',
  secondary: 'bg-surface text-ink border border-control hover:bg-raised hover:border-faint',
  ghost: 'text-muted hover:text-ink hover:bg-raised',
  danger: 'bg-negative-bg text-negative border border-negative/30 hover:border-negative/60',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md';
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({ variant = 'secondary', size = 'md', loading, icon, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={clsx(
        'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-control font-medium',
        'transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97]',
        'disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100',
        size === 'md' ? 'h-9 px-3.5 text-sm' : 'h-8 px-2.5 text-[13px]',
        VARIANTS[variant],
        className,
      )}
    >
      {loading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tone?: 'default' | 'danger';
}

export function IconButton({ label, tone = 'default', className, children, ...rest }: IconButtonProps) {
  return (
    <button
      {...rest}
      aria-label={label}
      title={label}
      className={clsx(
        'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-faint transition-[background-color,color,transform] duration-150 active:scale-[0.94]',
        tone === 'danger' ? 'hover:bg-negative-bg hover:text-negative' : 'hover:bg-raised hover:text-ink',
        className,
      )}
    >
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------
// Campos de formulario: etiqueta arriba, ayuda o error abajo.
// ---------------------------------------------------------------------
interface FieldProps {
  label: string;
  hint?: string;
  error?: string | null;
  optional?: boolean;
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode;
}

export function Field({ label, hint, error, optional, children }: FieldProps) {
  const id = useId();
  const descId = `${id}-desc`;
  const msg = error || hint;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
        {optional && <span className="ml-1.5 font-normal text-faint">opcional</span>}
      </label>
      {children({ id, 'aria-describedby': msg ? descId : undefined, 'aria-invalid': error ? true : undefined })}
      {msg && (
        <p id={descId} className={clsx('text-xs', error ? 'text-negative' : 'text-faint')}>
          {msg}
        </p>
      )}
    </div>
  );
}

const fieldBase =
  'w-full rounded-control border border-control bg-ground px-3 text-ink placeholder:text-faint transition-colors hover:border-faint focus:border-ink focus:outline-none aria-[invalid=true]:border-negative';

export const Input = ({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) => (
  <input {...rest} className={clsx(fieldBase, 'h-10', className)} />
);

export const Textarea = ({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea {...rest} className={clsx(fieldBase, 'min-h-[88px] resize-y py-2.5 leading-5', className)} />
);

export const Select = ({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...rest} className={clsx(fieldBase, 'h-10 appearance-none bg-[length:16px] bg-[right_10px_center] bg-no-repeat pr-9', className)} style={{ backgroundImage: CHEVRON }}>
    {children}
  </select>
);

const CHEVRON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23949494' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`;

// ---------------------------------------------------------------------
// Modal: centrado en escritorio, hoja desde abajo en el teléfono.
// ---------------------------------------------------------------------
interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: 'sm' | 'md' | 'lg';
}

// Modales abiertos, del de abajo al de arriba: Escape y Tab solo los maneja el de arriba.
const pila: symbol[] = [];

export function Modal({ open, onClose, title, description, children, footer, width = 'md' }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // onClose en una ref: si cambia en cada render, el efecto no se repite (no roba el foco al escribir).
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const yo = Symbol('modal');
    pila.push(yo);
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Foco en el primer campo (o en el panel).
    requestAnimationFrame(() => {
      const first = panelRef.current?.querySelector<HTMLElement>('input, select, textarea, [data-autofocus]');
      (first ?? panelRef.current)?.focus();
    });
    const onKey = (e: KeyboardEvent) => {
      if (pila[pila.length - 1] !== yo) return;
      if (e.key === 'Escape') closeRef.current();
      if (e.key === 'Tab' && panelRef.current) {
        const items = panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      pila.splice(pila.indexOf(yo), 1);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="anim-fade absolute inset-0 bg-black/70" onClick={onClose} aria-hidden />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={clsx(
          'anim-rise relative flex max-h-[92dvh] w-full flex-col rounded-t-2xl border border-border bg-surface shadow-[0_24px_64px_rgba(0,0,0,0.6)] focus:outline-none sm:rounded-card',
          width === 'lg' ? 'sm:max-w-3xl' : width === 'md' ? 'sm:max-w-xl' : 'sm:max-w-md',
        )}
      >
        <header className="flex items-start justify-between gap-4 px-5 pb-1 pt-5 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold leading-6">
              {title}
            </h2>
            {description && <div className="mt-1 text-sm text-muted">{description}</div>}
          </div>
          <IconButton label="Cerrar" onClick={onClose} className="-mr-2 -mt-1">
            <X className="h-4 w-4" />
          </IconButton>
        </header>
        <div className="overflow-y-auto px-5 py-4 sm:px-6">{children}</div>
        {footer && (
          <footer className="flex flex-col-reverse gap-2 border-t border-rule px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-6">
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
}

interface ConfirmProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({ open, title, message, confirmLabel, danger, loading, onConfirm, onClose }: ConfirmProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      width="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading} data-autofocus>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm text-muted">{message}</div>
    </Modal>
  );
}

// ---------------------------------------------------------------------
// Bloques de página
// ---------------------------------------------------------------------
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="font-condensed text-[28px] font-semibold leading-8 md:text-[32px] md:leading-9">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={clsx('rounded-card border border-border bg-surface', className)}>{children}</section>;
}

export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={clsx('inline-flex h-[22px] flex-none items-center whitespace-nowrap rounded-chip bg-raised px-2 text-xs font-medium text-muted', className)}>
      {children}
    </span>
  );
}

/** Barra gris del tamaño real del dato, mientras carga. */
export const Skeleton = ({ className }: { className?: string }) => <span className={clsx('block animate-pulse rounded bg-raised', className)} aria-hidden />;

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-6 text-sm text-muted" role="alert">
      <TriangleAlert className="h-4 w-4 flex-none text-negative" aria-hidden />
      <span className="min-w-0 flex-1">{message}</span>
      {onRetry && (
        <button onClick={onRetry} className="font-medium text-ink underline-offset-4 hover:underline">
          Reintentar
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------
// Búsqueda y filtros de las listas
// ---------------------------------------------------------------------
export function SearchInput({ value, onChange, placeholder, label, className }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; className?: string }) {
  return (
    <div className={clsx('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="h-9 w-full rounded-control border border-control bg-ground pl-9 pr-9 text-ink placeholder:text-faint transition-colors hover:border-faint focus:border-ink focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button onClick={() => onChange('')} aria-label="Borrar búsqueda" className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-faint hover:text-ink">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function FiltroChip({ activo, onClick, label, count }: { activo: boolean; onClick: () => void; label: ReactNode; count: number }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={activo}
      className={clsx(
        'inline-flex h-9 flex-none items-center gap-1.5 whitespace-nowrap rounded-control px-3 text-[13px] transition-colors duration-150 md:h-8',
        activo ? 'bg-ink text-ground' : 'text-muted hover:bg-raised hover:text-ink',
      )}
    >
      {label}
      <span className={clsx('num text-xs', activo ? 'text-ground/70' : 'text-faint')}>{count}</span>
    </button>
  );
}
