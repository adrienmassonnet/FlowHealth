// Every string the support form shows. Add `fr` / `de` objects here later;
// components only ever call t(), so they don't change. No em dashes.

const en = {
  title: 'How can we help?',
  intro: "Pick what it's about and we'll only ask what we need.",
  'issue.delivery': "My order hasn't arrived",
  'issue.damaged': 'It arrived damaged',
  'issue.reaction': 'I had an unwanted reaction',
  'issue.usage': 'Question about using Flow',
  'issue.subscription': 'My subscription',
  'issue.billing': 'Payment or discount code',
  'issue.ritual_partner': 'Ritual, partner or ambassador code',
  'issue.presale': 'A question before I order',
  'issue.feedback': 'Feedback or a suggestion',
  'issue.press': 'Press or media request',
  'issue.other': 'Something else',
  'field.topic': 'What is it about?',
  'topic.placeholder': 'Choose a topic',
  'sub.panel': 'Skip a delivery, pause, change how often it arrives, or update your address or payment. It all takes a minute on your subscription page.',
  'sub.button': 'Go to my subscription',
  'sub.cancel_rule': 'You can cancel your subscription once your second order has been delivered.',
  'sub.more': "My question isn't answered there",
  'field.first_name': 'First name',
  'field.last_name': 'Last name',
  'field.email': 'Your email',
  'field.order_number': 'Order number',
  'field.order_number_optional': 'Order number (optional)',
  'help.order_number': 'Find it in the subject line of your order confirmation email, e.g. #1042',
  'check.ok': 'Order found',
  'check.not_found': "We can't find this order with this email. Check the number (it looks like #1042, in the subject of your order confirmation) and use the email you ordered with.",
  'check.limited': "Too many tries. Please reply to your order confirmation email and we'll help you there.",
  'field.photos': 'Photos (up to 3)',
  'help.photos': 'Show the box and the damage',
  'field.phone': "Phone (optional, if you'd like a call back)",
  'field.message': 'Tell us more',
  'button.submit': 'Send',
  'button.sending': 'Sending',
  success: "Thanks, {first_name}. We've got your message and sent a confirmation to {email}. Your reference is #{ref}.",
  'error.generic': "Something went wrong and your message wasn't sent. Please try again, or email us at {support_email}.",
  'error.required': 'This field is required',
  'error.email': 'Please enter a valid email',
  'error.email_disposable': 'Please use a permanent email address so we can reach you.',
  'error.order_format': 'Order numbers look like #1042.',
  'error.photos': 'Up to 3 photos, 10 MB each',
  'error.rate_limited': "You've already sent several requests. We'll reply to those first.",
  'error.no_account': "We can't find a subscription for this email. Use the email you subscribed with.",
  'error.message_length': 'Please write between 10 and 1,000 characters',
  'error.check_required': 'Please check your order number first',
} as const;

export type StringKey = keyof typeof en;

const dictionaries = { en } as const;
export type Locale = keyof typeof dictionaries;

export function t(key: StringKey, vars: Record<string, string> = {}, locale: Locale = 'en'): string {
  const raw: string = dictionaries[locale][key] ?? dictionaries.en[key];
  return raw.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? `{${k}}`);
}
