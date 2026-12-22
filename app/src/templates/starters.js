// The emails the workspace comes with, in English and Spanish. They're only saved once Isabelle changes one, so her own
// wording always wins. Friendly, short and natural. Nothing here promises a result or states a fact about anyone.
import { MIN_FOLLOWERS_LABEL, PARTNERED_LINK } from '../data.js';

const mail = (id, title, category, recipient, language, subject, body, tone = 'Friendly') => ({ id, title, category, recipient, language, tone, subject, body: body.trim() });
/** The same email twice: English, then Spanish. */
const both = (slug, category, recipient, [title, subject, body], [tituloEs, asunto, cuerpo], tone) => [
  mail(`tpl-${slug}`, title, category, recipient, 'English', subject, body, tone),
  mail(`tpl-${slug}-es`, tituloEs, category, recipient, 'Spanish', asunto, cuerpo, tone),
];

export const STARTER_TEMPLATES = [
  // The first three keep their ids and text from before: she may have edited them.
  mail('tpl-intro', 'Management introduction', 'Creator recruitment', 'Creator', 'English', 'My Digital Crib and you', `Hi {{firstName}},

I’m {{owner}}, a manager at My Digital Crib. I came across your content and would love to connect about potential management opportunities. We help creators build meaningful brand partnerships and grow their careers.

Would you be open to a quick chat? I’d love to learn more about your goals and tell you about My Digital Crib.

Best,
{{owner}}`),
  mail('tpl-follow', 'Friendly follow-up', 'Follow-ups', 'Creator', 'English', 'Following up', `Hi {{firstName}},

I hope you’re having a lovely week! Just following up on my message about management opportunities with My Digital Crib. I’d still love to connect whenever you have a moment.

Let me know if you’re interested, and we can find a time that works for you.

Best,
{{owner}}`),
  mail('tpl-partners', 'Crib Partners invitation', 'Creator recruitment', 'Creator', 'English', 'An invitation to Crib Partners', `Hi {{firstName}},

Thank you for your interest in My Digital Crib! While My Digital Crib currently requires a minimum of ${MIN_FOLLOWERS_LABEL} followers, we’d love to stay connected through Crib Partners, our separate creator partnership path.

You can explore joining here: ${PARTNERED_LINK}

We look forward to seeing your content grow!

Best,
{{owner}}`),
  mail('tpl-intro-es', 'Presentación de management', 'Creator recruitment', 'Creator', 'Spanish', 'My Digital Crib y tú', `Hola {{firstName}}:

Soy {{owner}}, manager en My Digital Crib. Vi tu contenido y me encantaría hablar contigo sobre la posibilidad de representarte. Ayudamos a creadores a conseguir colaboraciones con marcas que tengan sentido para ellos.

¿Te gustaría que habláramos un rato? Quiero conocer tus metas y contarte cómo trabajamos.

Un abrazo,
{{owner}}`),
  mail('tpl-follow-es', 'Seguimiento amable', 'Follow-ups', 'Creator', 'Spanish', 'Te escribo de nuevo', `Hola {{firstName}}:

¡Espero que estés teniendo una linda semana! Te escribo de nuevo por mi mensaje sobre My Digital Crib. Sigo con muchas ganas de conversar cuando tengas un momento.

Si te interesa, dime qué día te queda bien.

Un abrazo,
{{owner}}`),

  ...both('intro-brand', 'Introductory messages', 'Brand', [
    'Introducing yourself to a brand', 'Creators for {{brandName}}', `Hi {{contactName}},

I’m {{managerName}}, a talent manager at My Digital Crib. I work with creators who could be a good match for {{brandName}}, and I’d love to know who looks after creator partnerships on your side.

Is that you, or is there someone else I should write to?

Thank you,
{{managerName}}`,
  ], [
    'Presentarte a una marca', 'Creadores para {{brandName}}', `Hola {{contactName}}:

Soy {{managerName}}, talent manager en My Digital Crib. Trabajo con creadores que podrían encajar muy bien con {{brandName}} y me gustaría saber quién lleva las colaboraciones con creadores en tu equipo.

¿Eres tú, o hay otra persona a la que deba escribirle?

Gracias,
{{managerName}}`,
  ]),
  ...both('meeting', 'Meeting confirmations', 'Anyone', [
    'Meeting confirmation', 'Our call on {{meetingDate}}', `Hi {{recipientName}},

We’re all set for {{meetingDate}} at {{meetingTime}} ({{timeZone}}). Here’s the link: {{meetingLink}}

If anything changes on your side, just let me know and we’ll find another time.

Talk soon,
{{managerName}}`,
  ], [
    'Confirmar una reunión', 'Nuestra llamada del {{meetingDate}}', `Hola {{recipientName}}:

Quedamos el {{meetingDate}} a las {{meetingTime}} ({{timeZone}}). Este es el enlace: {{meetingLink}}

Si te surge algo, avísame y buscamos otro momento.

Hablamos pronto,
{{managerName}}`,
  ]),
  ...both('approval', 'Management approvals', 'Manager', [
    'Asking management for approval', 'For your approval: {{creatorName}}', `Hi {{recipientName}},

Could you take a look at this when you have a moment?

What I need a yes on: {{whatNeedsApproval}}
Creator: {{creatorName}}
Why I think it’s a good idea: {{reason}}
I need an answer by: {{answerBy}}

I won’t go ahead until I hear from you. Happy to send more details.

Thank you,
{{managerName}}`,
  ], [
    'Pedir una aprobación', 'Para tu aprobación: {{creatorName}}', `Hola {{recipientName}}:

¿Puedes mirar esto cuando tengas un momento?

Lo que necesito aprobar: {{whatNeedsApproval}}
Creador: {{creatorName}}
Por qué me parece buena idea: {{reason}}
Necesito la respuesta antes del: {{answerBy}}

No avanzo hasta que me respondas. Si quieres más detalles, te los mando.

Gracias,
{{managerName}}`,
  ], 'Professional'),
  ...both('agreement', 'Agreements', 'Creator', [
    'Sending the agreement', 'Your My Digital Crib agreement', `Hi {{firstName}},

I’m so happy we’re doing this! You’ll find the agreement here: {{agreementLink}}

Please read it calmly, and ask me anything that isn’t clear before you sign. There are no silly questions.

Best,
{{managerName}}`,
  ], [
    'Enviar el acuerdo', 'Tu acuerdo con My Digital Crib', `Hola {{firstName}}:

¡Qué alegría que vayamos a trabajar juntos! Aquí tienes el acuerdo: {{agreementLink}}

Léelo con calma y pregúntame todo lo que no esté claro antes de firmar. No hay preguntas tontas.

Un abrazo,
{{managerName}}`,
  ]),
  ...both('onboarding', 'Onboarding', 'Creator', [
    'Welcome to My Digital Crib', 'Welcome to My Digital Crib, {{firstName}}!', `Hi {{firstName}},

Welcome! I’m really looking forward to working with you.

To get started, could you send me:
- Your latest analytics for each platform
- Your media kit, if you have one
- Brands you love, and brands you’d rather not work with
- Any exclusivity you have right now

Once I have those, we’ll plan your first weeks together.

Best,
{{managerName}}`,
  ], [
    'Bienvenida a My Digital Crib', '¡Te damos la bienvenida, {{firstName}}!', `Hola {{firstName}}:

¡Qué ganas de empezar a trabajar contigo!

Para arrancar, ¿me puedes mandar esto?
- Tus estadísticas más recientes de cada plataforma
- Tu media kit, si tienes
- Marcas que te encantan y marcas con las que prefieres no trabajar
- Cualquier exclusividad que tengas ahora mismo

Cuando lo tenga, planeamos tus primeras semanas.

Un abrazo,
{{managerName}}`,
  ]),
  ...both('offboarding', 'Offboarding', 'Creator', [
    'Ending the work together', 'Our next steps', `Hi {{firstName}},

As we discussed, our work together ends on {{endDate}}.

Before then, I’ll send you a list of anything still open, including content to deliver and payments on their way. If you see something missing, tell me and I’ll sort it out.

Thank you for everything. I’m wishing you the very best.

Warmly,
{{managerName}}`,
  ], [
    'Cerrar el trabajo juntos', 'Nuestros próximos pasos', `Hola {{firstName}}:

Como hablamos, nuestro trabajo juntos termina el {{endDate}}.

Antes de esa fecha te mando una lista con lo que queda abierto, como contenido por entregar y pagos en camino. Si ves que falta algo, dímelo y lo resuelvo.

Gracias por todo. Te deseo lo mejor.

Con cariño,
{{managerName}}`,
  ], 'Warm'),
  ...both('pitch', 'Brand pitches', 'Brand', [
    'Short brand pitch', '{{creatorName}} x {{brandName}}', `Hi {{contactName}},

I work with {{creatorName}} ({{instagramHandle}}), who creates {{niche}} content, and I thought of {{brandName}} because {{whyItFits}}.

One idea: {{contentIdea}}

Would this be interesting for an upcoming campaign? I’m happy to share audience details and past work.

Best,
{{managerName}}`,
  ], [
    'Propuesta corta a una marca', '{{creatorName}} x {{brandName}}', `Hola {{contactName}}:

Trabajo con {{creatorName}} ({{instagramHandle}}), que crea contenido de {{niche}}, y pensé en {{brandName}} porque {{whyItFits}}.

Una idea: {{contentIdea}}

¿Les interesaría para una próxima campaña? Con gusto te comparto datos de su audiencia y trabajos anteriores.

Saludos,
{{managerName}}`,
  ]),
  ...both('inbound', 'Inbound inquiries', 'Brand', [
    'Replying to a brand’s first email', 'Re: {{campaignName}}', `Hi {{contactName}},

Thank you for thinking of {{creatorName}}! I manage their partnerships, so I’m the right person to talk to.

Could you send me a few details so we can give you a proper answer?
- What you’d like {{creatorName}} to create
- Your timeline
- Your budget
- Where and for how long you’d use the content
- Any exclusivity

Looking forward to hearing more,
{{managerName}}`,
  ], [
    'Responder al primer email de una marca', 'Re: {{campaignName}}', `Hola {{contactName}}:

¡Gracias por pensar en {{creatorName}}! Yo llevo sus colaboraciones, así que puedes hablarlo conmigo.

¿Me mandas unos detalles para darte una buena respuesta?
- Qué contenido buscan
- Fechas
- Presupuesto
- Dónde y por cuánto tiempo usarían el contenido
- Si piden exclusividad

Quedo pendiente,
{{managerName}}`,
  ]),
  ...both('negotiation', 'Negotiations', 'Brand', [
    'Answering an offer', 'Re: {{campaignName}}', `Hi {{contactName}},

Thank you for the offer. {{creatorName}} likes the idea, and we’d love to make it work.

For {{deliverables}}, their rate is {{currency}} {{askingRate}}. If the budget is fixed, we can look at fewer pieces or a shorter usage period.

What would work best for you?

Best,
{{managerName}}`,
  ], [
    'Responder a una oferta', 'Re: {{campaignName}}', `Hola {{contactName}}:

Gracias por la oferta. A {{creatorName}} le gusta la idea y queremos que funcione.

Por {{deliverables}}, su tarifa es {{currency}} {{askingRate}}. Si el presupuesto es fijo, podemos hablar de menos piezas o de un período de uso más corto.

¿Qué les queda mejor?

Saludos,
{{managerName}}`,
  ], 'Professional'),
  ...both('usage', 'Usage rights', 'Brand', [
    'Asking about usage rights', 'Usage for {{campaignName}}', `Hi {{contactName}},

Before we confirm {{campaignName}}, could you clarify how the content would be used?

- Which channels, and in which countries
- Organic only, or paid ads too
- For how long, and from which date
- Whether you need the raw files

The rate we discussed covers organic posting only, so anything else would be quoted on top.

Thank you,
{{managerName}}`,
  ], [
    'Preguntar por los derechos de uso', 'Uso del contenido de {{campaignName}}', `Hola {{contactName}}:

Antes de confirmar {{campaignName}}, ¿me aclaras cómo usarían el contenido?

- En qué canales y en qué países
- Solo orgánico o también anuncios pagados
- Por cuánto tiempo y desde qué fecha
- Si necesitan los archivos originales

La tarifa que hablamos cubre solo la publicación orgánica; lo demás se cotiza aparte.

Gracias,
{{managerName}}`,
  ], 'Professional'),
  ...both('campaign-update', 'Campaign updates', 'Brand', [
    'Campaign update for the brand', '{{campaignName}}: where we are', `Hi {{contactName}},

A quick update on {{campaignName}}:

- Done: {{done}}
- In progress: {{inProgress}}
- Next date: {{nextDate}}

Is there anything you need from us in the meantime?

Best,
{{managerName}}`,
  ], [
    'Contarle a la marca cómo va la campaña', '{{campaignName}}: cómo vamos', `Hola {{contactName}}:

Te cuento rápido cómo va {{campaignName}}:

- Listo: {{done}}
- En camino: {{inProgress}}
- Próxima fecha: {{nextDate}}

¿Necesitas algo de nuestra parte mientras tanto?

Saludos,
{{managerName}}`,
  ]),
  ...both('content-approval', 'Content approvals', 'Brand', [
    'Sending content for approval', 'For your review: {{campaignName}}', `Hi {{contactName}},

{{creatorName}}’s content for {{campaignName}} is ready for you: {{contentLinks}}

Could you send us your feedback by {{answerBy}}? If there are changes, it helps a lot to get them all in one message.

We’ll wait for your written OK before posting.

Thank you,
{{managerName}}`,
  ], [
    'Enviar contenido para aprobar', 'Para revisar: {{campaignName}}', `Hola {{contactName}}:

Ya está el contenido de {{creatorName}} para {{campaignName}}: {{contentLinks}}

¿Nos mandas tus comentarios antes del {{answerBy}}? Si hay cambios, nos ayuda mucho recibirlos todos en un solo mensaje.

Esperamos tu OK por escrito antes de publicar.

Gracias,
{{managerName}}`,
  ]),
  ...both('payment', 'Payment reminders', 'Brand', [
    'Payment reminder', 'Invoice {{invoiceNumber}}', `Hi {{contactName}},

I hope you’re well. I’m checking in on invoice {{invoiceNumber}} for {{campaignName}}, which was due on {{dueDate}}.

Could you let me know when we can expect the payment? If you need anything from us to process it, I’ll send it right away.

Thank you,
{{managerName}}`,
  ], [
    'Recordatorio de pago', 'Factura {{invoiceNumber}}', `Hola {{contactName}}:

Espero que estés bien. Te escribo por la factura {{invoiceNumber}} de {{campaignName}}, que vencía el {{dueDate}}.

¿Me confirmas para cuándo podemos esperar el pago? Si necesitan algo de nuestra parte para procesarlo, lo mando enseguida.

Gracias,
{{managerName}}`,
  ], 'Professional'),
  ...both('weekly-update', 'Weekly creator updates', 'Creator', [
    'Weekly report for a creator', 'Your ideas for this week', `Hi {{firstName}},

Your new report is ready: {{reportLink}}

If you only have time for one thing, I’d start with this: {{firstIdea}}

Tell me what you think, and which idea feels most like you.

Best,
{{managerName}}`,
  ], [
    'Reporte semanal para un creador', 'Tus ideas de esta semana', `Hola {{firstName}}:

Ya está tu nuevo reporte: {{reportLink}}

Si solo tienes tiempo para una cosa, yo empezaría por esta: {{firstIdea}}

Cuéntame qué te parece y con cuál te identificas más.

Un abrazo,
{{managerName}}`,
  ]),
  ...both('apology', 'Professional apologies', 'Anyone', [
    'Owning a mistake', 'An apology from me', `Hi {{recipientName}},

I’m sorry about {{whatHappened}}. That was on us, and I understand the trouble it caused.

Here’s what I’m doing about it: {{howItGetsFixed}}. You’ll hear from me by {{answerBy}}.

Thank you for your patience,
{{managerName}}`,
  ], [
    'Reconocer un error', 'Una disculpa de mi parte', `Hola {{recipientName}}:

Lamento {{whatHappened}}. Fue un error nuestro y entiendo las molestias que te causó.

Esto es lo que estoy haciendo: {{howItGetsFixed}}. Te escribo antes del {{answerBy}}.

Gracias por tu paciencia,
{{managerName}}`,
  ], 'Warm'),
  ...both('out-of-office', 'Out-of-office messages', 'Anyone', [
    'Out of office', 'Away until {{returnDate}}', `Hi,

Thanks for your message. I’m away until {{returnDate}} and will reply when I’m back.

If it can’t wait, please write to {{backupContact}}.

Best,
{{managerName}}`,
  ], [
    'Fuera de la oficina', 'Vuelvo el {{returnDate}}', `Hola:

Gracias por tu mensaje. Vuelvo el {{returnDate}} y te respondo entonces.

Si es urgente, escribe a {{backupContact}}.

Saludos,
{{managerName}}`,
  ], 'Professional'),
];
