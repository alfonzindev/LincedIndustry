import { useEffect, useRef, useState } from 'react';
import { Download, Eye, X } from 'lucide-react';
import { Modal } from '../ui/Modal';

interface Props {
  title: string;
  filename: string;
  makePdf: () => Blob;
  label?: string;
  className?: string;
  disabled?: boolean;
}

/** Genera el PDF bajo demanda y permite revisarlo antes de descargarlo. */
export function PdfPreviewButton({ title, filename, makePdf, label = 'Vista previa PDF', className = 'btn btn-sm', disabled = false }: Props) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const urlRef = useRef('');

  const release = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = '';
  };
  useEffect(() => () => release(), []);

  const preview = () => {
    release();
    const objectUrl = URL.createObjectURL(makePdf());
    urlRef.current = objectUrl;
    setUrl(objectUrl);
    setOpen(true);
  };
  const close = () => { setOpen(false); setUrl(''); release(); };

  return <>
    <button type="button" className={className} disabled={disabled} onClick={preview}><Eye size={14} /> {label}</button>
    <Modal open={open} onClose={close} title={title} size="xl" footer={
      <><button type="button" className="btn" onClick={close}><X size={15} /> Cerrar vista previa</button>{url && <a className="btn btn-primary" href={url} download={filename}><Download size={15} /> Descargar PDF</a>}</>
    }>
      <div className="pdf-preview-caption"><Eye size={15} /> Revisa el documento antes de descargarlo. Los datos se generan con los registros actuales del sistema.</div>
      {url && <iframe className="pdf-preview-frame" src={url} title={title} />}
    </Modal>
  </>;
}
