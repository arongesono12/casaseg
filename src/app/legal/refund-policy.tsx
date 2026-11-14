import { LegalPage } from '@/components/legal-page';
import { defineCopy, useCopy } from '@/providers/i18n-context';

// Mismo texto que la página /refund-policy de la web (src/i18n/refundPolicyContent.ts):
// si cambia allí, cambia aquí. El primer pago se retiene hasta 48 h después de
// la entrada y la comisión de CasasEG es del 5 % sobre la renta.
const refundCopy = defineCopy({
  es: { title: 'Cancelación y reembolsos', description: 'Cuándo y cuánto se devuelve si cancelas un alquiler o un plan de propietario, y cómo pedirlo.', summary: 'Cada vivienda indica su política de cancelación y la aceptas antes de pagar. Aquí explicamos qué significa cada una, qué dinero se devuelve siempre y cómo pedir un reembolso.', contactTitle: '¿Necesitas un reembolso?', contactDescription: 'Escríbenos con el número de contrato o la referencia del pago y el motivo. Revisamos el caso con las dos partes.', contactLabel: 'Pedir un reembolso' },
  fr: { title: 'Annulation et remboursements', description: 'Quand et combien est remboursé si vous annulez une location ou un forfait propriétaire, et comment le demander.', summary: 'Chaque logement indique sa politique d’annulation, que vous acceptez avant de payer. Nous expliquons ici chaque niveau, ce qui est toujours remboursé et comment demander un remboursement.', contactTitle: 'Besoin d’un remboursement ?', contactDescription: 'Écrivez-nous avec le numéro de contrat ou la référence du paiement et le motif. Nous examinons le cas avec les deux parties.', contactLabel: 'Demander un remboursement' },
  en: { title: 'Cancellation and refunds', description: 'When and how much is refunded if you cancel a rental or an owner plan, and how to request it.', summary: 'Each home states its cancellation policy, which you accept before paying. Here we explain what each one means, what is always refunded and how to request a refund.', contactTitle: 'Need a refund?', contactDescription: 'Write to us with the contract number or payment reference and the reason. We review the case with both parties.', contactLabel: 'Request a refund' },
});

const sections = [
  {
    title: 'El primer pago queda retenido hasta la entrada',
    body: 'CasasEG guarda el primer pago de cada contrato y no lo entrega al propietario hasta 48 h después de la fecha de entrada que figura en el contrato.',
    items: [
      'El primer pago incluye la renta, la fianza, la limpieza, la luz, el agua, la tarifa de servicio y los impuestos que muestre el desglose.',
      'Si no hay cancelación ni reclamación en ese plazo, CasasEG libera el dinero al propietario, menos la comisión del 5 % sobre la renta.',
      'Los pagos mensuales siguientes se entregan al propietario en el momento: a partir de ahí, una salida anticipada se rige por el preaviso del contrato.',
    ],
  },
  {
    title: 'Qué se devuelve según la política de la vivienda',
    body: 'El porcentaje depende de cuánto antes de la fecha de entrada canceles.',
    items: [
      'Flexible: 100 % de la renta hasta 24 h antes de la entrada.',
      'Estándar: 100 % hasta 7 días antes; 50 % entre 7 días y 24 h antes.',
      'Estricta: 50 % hasta 14 días antes; después, nada de la renta.',
      'Personalizada: lo que diga el contrato, respetando siempre las garantías del apartado siguiente.',
      'Antes de que se cobre el pago puedes anular la orden desde CasasEG sin ningún coste.',
    ],
  },
  {
    title: 'Lo que se devuelve siempre',
    body: 'Estas garantías se aplican en cualquier política, también en la personalizada.',
    items: [
      'Si no llegas a entrar en la vivienda, se devuelven íntegras la fianza, la limpieza, la luz y el agua.',
      'La tarifa de servicio y los impuestos se devuelven en la misma proporción que la renta: si recuperas el 50 % de la renta, recuperas el 50 % de esos cargos.',
      'Si la vivienda no coincide con el anuncio, no está disponible o no se entregan las llaves, avísanos en las 48 h siguientes a la fecha de entrada: se devuelve el 100 % del primer pago, cargos incluidos.',
      'Un cobro duplicado o hecho por error se devuelve completo.',
    ],
  },
  {
    title: 'Comisión de CasasEG',
    body: 'CasasEG cobra al propietario una comisión del 5 %, solo sobre la renta.',
    items: [
      'Nunca se aplica sobre la fianza, la limpieza, la luz ni el agua.',
      'Si se devuelve parte de la renta, la comisión solo se aplica sobre la parte que conserva el propietario.',
    ],
  },
  {
    title: 'Planes de propietario',
    body: 'Puedes pedir el reembolso completo de un plan en los 7 días siguientes al pago, si todavía no has publicado ninguna vivienda con él.',
    items: [
      'Pasados 7 días, o si ya publicaste alguna vivienda, el plan no se reembolsa: sigue activo hasta que vence y puedes no renovarlo.',
      'Un pago duplicado o un plan que no se llegó a activar se devuelve completo.',
    ],
  },
  {
    title: 'Cómo pedir un reembolso',
    body: 'Escríbenos con los datos del pago y revisamos el caso con las dos partes.',
    items: [
      'Envía un correo a support@casaseg.com o usa la página de contacto, indicando el número de contrato o la referencia del pago y el motivo.',
      'Si reclamas porque la vivienda no coincide con el anuncio, adjunta fotos o cualquier prueba.',
      'El reembolso se hace al mismo método con el que pagaste (FondosEG, Muni Dinero, Ecobank Pay o tarjeta) y en FCFA.',
    ],
  },
  {
    title: 'La fianza al terminar el contrato',
    body: 'Una vez liberado el primer pago, el propietario custodia la fianza.',
    items: [
      'El propietario la devuelve al terminar el contrato según lo firmado, descontando solo los daños o deudas que el contrato permita.',
      'Si hay desacuerdo, CasasEG puede mediar con el contrato y los registros de pago, pero ya no tiene la fianza en su poder.',
    ],
    note: 'Esta política forma parte de los Términos y Condiciones. Lo que diga la ley aplicable a favor del consumidor prevalece sobre ella.',
  },
] as const;

export default function RefundPolicy() {
  const copy = useCopy(refundCopy);
  return (
    <LegalPage
      title={copy.title}
      description={copy.description}
      updated="12 nov 2026"
      documentUrl="https://casaseg.com/es/refund-policy"
      summary={copy.summary}
      contactTitle={copy.contactTitle}
      contactDescription={copy.contactDescription}
      contactLabel={copy.contactLabel}
      sections={sections}
    />
  );
}
