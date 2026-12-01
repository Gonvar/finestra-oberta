import { toast } from 'sonner';

type Props = { text: string };

export default function Copia({ text }: Props) {
  async function copia() {
    try {
      await navigator.clipboard.writeText(text);
      toast('Copiat');
    } catch (e) {
      // El navegador pot negar el porta-retalls (permisos, pàgina sense focus): el text segueix a la vista.
      if (!(e instanceof DOMException)) throw e;
      // Un avís llarg que demana fer alguna cosa necessita més temps per llegir-lo que «Copiat».
      toast("No s'ha pogut copiar. Selecciona el text i copia'l a mà.", { duration: 8000 });
    }
  }

  return (
    <button type="button" className="copia" onClick={copia}>
      Copia
    </button>
  );
}
