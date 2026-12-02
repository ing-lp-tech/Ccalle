import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button, Field, Input, Modal } from '../../components/ui';
import { errorMessage } from '../../lib/supabase';
import { decimalChars, numToInput, parseDecimal } from '../../lib/format';
import { useGuardarTipoInventario, type Clase } from '../../services/inventario';
import type { TipoInsumo, TipoTela } from '../../types';

interface Props {
  open: boolean;
  clase: Clase;
  tipo: TipoTela | TipoInsumo | null; // null = alta
  onClose: () => void;
  /** Se llama con el tipo recién guardado (para elegirlo en el ingreso). */
  onGuardado?: (id: number) => void;
}

export function TipoForm({ open, clase, tipo, onClose, onGuardado }: Props) {
  const guardar = useGuardarTipoInventario(clase);
  const [nombre, setNombre] = useState('');
  const [composicion, setComposicion] = useState('');
  const [onzas, setOnzas] = useState('');
  const [intento, setIntento] = useState(false);

  useEffect(() => {
    if (!open) return;
    setIntento(false);
    setNombre(tipo?.nombre ?? '');
    setComposicion(tipo?.composicion ?? '');
    setOnzas(tipo && 'onzas' in tipo ? numToInput(tipo.onzas) : '');
  }, [open, tipo]);

  const esTela = clase === 'tela';
  const onzasNum = parseDecimal(onzas);
  const errNombre = !nombre.trim() ? 'Escribí el nombre.' : undefined;
  const errOnzas = onzasNum !== null && (Number.isNaN(onzasNum) || onzasNum <= 0) ? 'Escribí un número mayor a 0, ej: 8 o 10,5.' : undefined;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setIntento(true);
    if (errNombre || errOnzas) return;
    try {
      const t = await guardar.mutateAsync({ id: tipo?.id, input: { nombre, composicion, onzas: esTela ? onzasNum : undefined } });
      toast.success(tipo ? 'Cambios guardados' : `Tipo “${t.nombre}” agregado`);
      onGuardado?.(t.id);
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const titulo = tipo ? tipo.nombre : esTela ? 'Nuevo tipo de tela' : 'Nuevo tipo de insumo';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={titulo}
      description={tipo ? 'Los cambios se ven en todos los lotes de este tipo.' : esTela ? 'Registralo antes de ingresar sus rollos.' : 'Registralo antes de ingresar el insumo.'}
      width="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" type="submit" form="tipo-inv-form" loading={guardar.isPending}>
            {tipo ? 'Guardar cambios' : 'Guardar tipo'}
          </Button>
        </>
      }
    >
      <form id="tipo-inv-form" onSubmit={submit} noValidate className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <Field label="Nombre" error={intento ? errNombre : undefined}>
            {(p) => <Input {...p} value={nombre} maxLength={100} autoComplete="off" placeholder={esTela ? 'Ej: Gabardina' : 'Ej: Botones'} onChange={(e) => setNombre(e.target.value)} />}
          </Field>
        </div>
        <div className={esTela ? 'col-span-2 sm:col-span-1' : 'col-span-2'}>
          <Field label="Composición" optional>
            {(p) => <Input {...p} value={composicion} maxLength={150} autoComplete="off" placeholder={esTela ? 'Ej: 100% algodón' : 'Ej: Metal'} onChange={(e) => setComposicion(e.target.value)} />}
          </Field>
        </div>
        {esTela && (
          <div className="col-span-2 sm:col-span-1">
            <Field label="Onzas" optional error={intento ? errOnzas : undefined}>
              {(p) => <Input {...p} value={onzas} inputMode="decimal" autoComplete="off" placeholder="Ej: 8" className="num" onChange={(e) => setOnzas(decimalChars(e.target.value))} />}
            </Field>
          </div>
        )}
      </form>
    </Modal>
  );
}
