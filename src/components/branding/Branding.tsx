import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { settingsApi } from '../../api/client';
import type { AppSettingsResponse } from '../../api/types';

const EMPTY: AppSettingsResponse = {
  companyName: '', slogan: '', location: '', logoUrl: '',
  accentColor: '#d4af37', bgDark: '#0a0a0a', bgLight: '#ffffff',
  textDark: '#f5f5f5', textLight: '#0a0a0a',
  heroImageUrl: '',
  aboutTitle: '', aboutSubtitle: '',
  aboutText1: '', aboutText2: '', aboutText3: '',
  aboutImageUrl: '', aboutYearsBadge: '', aboutYearsLabel: '',
  showAbout: true, showServices: true, showStaff: true, showMerch: false,
  merchTitle: 'Nuestra Tienda', merchSubtitle: 'Llevate algo especial a casa',
  whatsappNumber: '',
  showGallery: false, galleryTitle: 'Nuestros Trabajos', gallerySubtitle: 'Una muestra de lo mejor que hacemos',
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl border p-5 space-y-4">
      <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide border-b pb-2">{title}</h2>
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-medium text-gray-600">{label}</label>
      {children}
    </div>
  );
}

function Input({ value, onChange, placeholder, type = 'text' }: {
  value: string; onChange: (v: string) => void; placeholder?: string; type?: string;
}) {
  return (
    <input
      type={type}
      value={value ?? ''}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      className="input-field"
    />
  );
}

function Textarea({ value, onChange, rows = 3 }: {
  value: string; onChange: (v: string) => void; rows?: number;
}) {
  return (
    <textarea
      value={value ?? ''}
      onChange={e => onChange(e.target.value)}
      rows={rows}
      className="input-field resize-none"
    />
  );
}

function Toggle({ label, description, checked, onChange }: {
  label: string; description?: string; checked: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between py-2">
      <div>
        <p className="text-sm font-medium text-gray-700">{label}</p>
        {description && <p className="text-xs text-gray-400 mt-0.5">{description}</p>}
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`w-11 h-6 rounded-full transition-colors flex items-center px-0.5 flex-shrink-0 ${checked ? 'bg-indigo-500' : 'bg-gray-200'}`}
      >
        <div className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
      </button>
    </div>
  );
}

function ColorField({ label, value, onChange }: {
  label: string; value: string; onChange: (v: string) => void;
}) {
  return (
    <Field label={label}>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value ?? '#000000'}
          onChange={e => onChange(e.target.value)}
          className="w-10 h-9 rounded border border-gray-300 cursor-pointer p-0.5"
        />
        <input
          type="text"
          value={value ?? ''}
          onChange={e => onChange(e.target.value)}
          placeholder="#000000"
          maxLength={7}
          className="input-field flex-1 font-mono"
        />
      </div>
    </Field>
  );
}

export default function Branding() {
  const [form, setForm] = useState<AppSettingsResponse>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    settingsApi.getSettings()
      .then(setForm)
      .catch(() => toast.error('Error al cargar la configuración'))
      .finally(() => setLoading(false));
  }, []);

  const set = <K extends keyof AppSettingsResponse>(key: K, value: AppSettingsResponse[K]) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await settingsApi.updateSettings(form);
      setForm(updated);
      toast.success('Configuración guardada');
    } catch (e: any) {
      toast.error(e.message || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64 text-gray-400">Cargando...</div>;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Personalización</h1>
          <p className="text-sm text-gray-500 mt-0.5">Configura la apariencia y contenido del sitio público</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-5 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
        >
          {saving ? 'Guardando...' : 'Guardar cambios'}
        </button>
      </div>

      {/* Identidad */}
      <Section title="Identidad">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Nombre de la empresa">
            <Input value={form.companyName} onChange={v => set('companyName', v)} placeholder="Elegance Studio" />
          </Field>
          <Field label="Ubicación">
            <Input value={form.location} onChange={v => set('location', v)} placeholder="Las Piedras, Uruguay" />
          </Field>
        </div>
        <Field label="Slogan">
          <Textarea value={form.slogan} onChange={v => set('slogan', v)} rows={2} />
        </Field>
        <Field label="URL del logo (opcional)">
          <Input value={form.logoUrl ?? ''} onChange={v => set('logoUrl', v)} placeholder="https://..." />
          {form.logoUrl && (
            <img src={form.logoUrl} alt="Logo preview" className="mt-2 h-12 object-contain rounded border" />
          )}
        </Field>
      </Section>

      {/* Hero */}
      <Section title="Hero (imagen de fondo principal)">
        <Field label="URL de la imagen hero">
          <Input value={form.heroImageUrl} onChange={v => set('heroImageUrl', v)} placeholder="https://..." />
        </Field>
        {form.heroImageUrl && (
          <img src={form.heroImageUrl} alt="Hero preview" className="w-full h-40 object-cover rounded-lg border" />
        )}
      </Section>

      {/* Historia */}
      <Section title="Historia / About">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Título">
            <Input value={form.aboutTitle} onChange={v => set('aboutTitle', v)} placeholder="Nuestra Historia" />
          </Field>
          <Field label="Subtítulo">
            <Input value={form.aboutSubtitle} onChange={v => set('aboutSubtitle', v)} placeholder="Desde 2018" />
          </Field>
        </div>
        <Field label="Párrafo 1">
          <Textarea value={form.aboutText1} onChange={v => set('aboutText1', v)} />
        </Field>
        <Field label="Párrafo 2">
          <Textarea value={form.aboutText2} onChange={v => set('aboutText2', v)} />
        </Field>
        <Field label="Párrafo 3">
          <Textarea value={form.aboutText3} onChange={v => set('aboutText3', v)} />
        </Field>
        <Field label="URL de la imagen">
          <Input value={form.aboutImageUrl} onChange={v => set('aboutImageUrl', v)} placeholder="https://..." />
        </Field>
        {form.aboutImageUrl && (
          <img src={form.aboutImageUrl} alt="About preview" className="w-full h-40 object-cover rounded-lg border" />
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label='Badge de años (ej: "5+")'>
            <Input value={form.aboutYearsBadge} onChange={v => set('aboutYearsBadge', v)} placeholder="5+" />
          </Field>
          <Field label='Etiqueta del badge (ej: "Años de Excelencia")'>
            <Input value={form.aboutYearsLabel} onChange={v => set('aboutYearsLabel', v)} placeholder="Años de Excelencia" />
          </Field>
        </div>
      </Section>

      {/* Secciones visibles */}
      <Section title="Secciones del sitio">
        <p className="text-xs text-gray-400 -mt-1 mb-2">Activá o desactivá cada sección del sitio público (Hero, Contacto, Navbar y Footer siempre se muestran).</p>
        <div className="divide-y">
          <Toggle label="Historia / Nosotros" description="Sección con la historia del negocio e imagen" checked={form.showAbout} onChange={v => set('showAbout', v)} />
          <Toggle label="Servicios" description="Carrusel de categorías de servicios con precios" checked={form.showServices} onChange={v => set('showServices', v)} />
          <Toggle label="Equipo" description="Carrusel de profesionales del equipo" checked={form.showStaff} onChange={v => set('showStaff', v)} />
          <Toggle label="Merchandising / Tienda" description="Grilla de productos a la venta" checked={form.showMerch} onChange={v => set('showMerch', v)} />
          <Toggle label="Galería de fotos" description="Grilla de imágenes de trabajos realizados" checked={form.showGallery} onChange={v => set('showGallery', v)} />
        </div>
      </Section>

      {/* Galería config */}
      <Section title="Configuración de la galería">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Título de la sección">
            <Input value={form.galleryTitle} onChange={v => set('galleryTitle', v)} placeholder="Nuestros Trabajos" />
          </Field>
          <Field label="Subtítulo">
            <Input value={form.gallerySubtitle} onChange={v => set('gallerySubtitle', v)} placeholder="Una muestra de lo mejor que hacemos" />
          </Field>
        </div>
        <p className="text-xs text-gray-400">Las fotos se gestionan desde la sección <strong>Galería</strong> del menú.</p>
      </Section>

      {/* Merchandising config */}
      <Section title="Configuración de la tienda">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Título de la sección">
            <Input value={form.merchTitle} onChange={v => set('merchTitle', v)} placeholder="Nuestra Tienda" />
          </Field>
          <Field label="Subtítulo">
            <Input value={form.merchSubtitle} onChange={v => set('merchSubtitle', v)} placeholder="Llevate algo especial a casa" />
          </Field>
        </div>
        <Field label="Número de WhatsApp para compras (sin + ni espacios, ej: 59899123456)">
          <Input value={form.whatsappNumber} onChange={v => set('whatsappNumber', v)} placeholder="59899123456" />
        </Field>
        <p className="text-xs text-gray-400">Al hacer clic en "Consultar" se abre WhatsApp con un mensaje pre-llenado al número ingresado.</p>
      </Section>

      {/* Colores */}
      <Section title="Colores">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ColorField label="Color de acento" value={form.accentColor} onChange={v => set('accentColor', v)} />
          <div />
          <ColorField label="Fondo modo oscuro" value={form.bgDark} onChange={v => set('bgDark', v)} />
          <ColorField label="Fondo modo claro" value={form.bgLight} onChange={v => set('bgLight', v)} />
          <ColorField label="Texto modo oscuro" value={form.textDark} onChange={v => set('textDark', v)} />
          <ColorField label="Texto modo claro" value={form.textLight} onChange={v => set('textLight', v)} />
        </div>
        {/* Preview strip */}
        <div className="flex gap-2 mt-2">
          {[form.accentColor, form.bgDark, form.bgLight, form.textDark, form.textLight].map((c, i) => (
            <div key={i} className="w-8 h-8 rounded-full border border-gray-200 shadow-sm" style={{ background: c }} title={c} />
          ))}
        </div>
      </Section>

      <div className="flex justify-end pb-6">
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-6 py-2.5 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
        >
          {saving ? 'Guardando...' : 'Guardar cambios'}
        </button>
      </div>
    </div>
  );
}
