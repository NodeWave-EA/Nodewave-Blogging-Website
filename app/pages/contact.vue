<script setup lang="ts">
import { useClipboard } from '@vueuse/core'
import { z } from 'zod'

import type { FormSubmitEvent } from '@nuxt/ui'
import type { ContactSubject } from '~~/server/utils/contact-email-templates'

definePageMeta({
  layout: 'default',
})

const runtimeConfig = useRuntimeConfig()
const siteName = runtimeConfig.public.siteName || 'NodeWave'
const siteUrl = runtimeConfig.public.siteUrl || ''

useSeoMeta({
  title: `Contact | ${siteName}`,
  description: `Contact ${siteName} regarding article proposals, technical corrections, or engineering inquiries.`,
  ogTitle: `Contact | ${siteName}`,
  ogDescription: `Contact ${siteName} regarding article proposals, technical corrections, or engineering inquiries.`,
  ogUrl: siteUrl
    ? `${siteUrl.replace(/\/$/, '')}/contact`
    : undefined,
})

type TopicOption = {
  value: ContactSubject
  label: string
  shortLabel: string
  description: string
  icon: string
  placeholder: string
}

const topicOptions: TopicOption[] = [
  {
    value: 'general',
    label: 'General Inquiry',
    shortLabel: 'General',
    description: 'Questions about NodeWave, published articles, or operations.',
    icon: 'i-lucide-message-square',
    placeholder: 'State your question and provide any relevant background details...',
  },
  {
    value: 'article-pitch',
    label: 'Article Proposal',
    shortLabel: 'Proposal',
    description: 'Submit a proposed topic, tutorial, or technical case study.',
    icon: 'i-lucide-file-text',
    placeholder: 'Include a proposed title, intended audience, and a brief section outline...',
  },
  {
    value: 'technical-collaboration',
    label: 'Technical Collaboration',
    shortLabel: 'Collaboration',
    description: 'Open-source software, joint research, or technical partnerships.',
    icon: 'i-lucide-git-branch',
    placeholder: 'Describe the project scope, repository links, and proposed collaboration...',
  },
  {
    value: 'engineering-consulting',
    label: 'Engineering Consulting Inquiry',
    shortLabel: 'Consulting',
    description: 'IoT systems, embedded hardware, or web platform development.',
    icon: 'i-lucide-cpu',
    placeholder: 'Outline your technical requirements, schedule, and project objectives...',
  },
  {
    value: 'correction-feedback',
    label: 'Article Correction or Feedback',
    shortLabel: 'Correction',
    description: 'Report an error, outdated code sample, or technical update.',
    icon: 'i-lucide-flag',
    placeholder: 'Include the article URL, the relevant section, and the proposed correction...',
  },
]

const contactFormSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name.').max(100),
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  subject: z.enum([
    'article-pitch',
    'technical-collaboration',
    'engineering-consulting',
    'correction-feedback',
    'general',
  ]),
  organization: z.string().trim().max(120).optional(),
  message: z.string().trim().min(20, 'Please enter at least 20 characters.').max(4000),
  website: z.string().max(0).optional(),
})

type ContactFormState = z.output<typeof contactFormSchema>

const state = reactive<ContactFormState>({
  name: '',
  email: '',
  subject: 'general',
  organization: '',
  message: '',
  website: '',
})

const selectedTopic = computed<TopicOption>(() =>
  topicOptions.find(option => option.value === state.subject) ?? topicOptions[0]!)

const messageLength = computed(() => state.message.length)

const CONTACT_EMAIL = 'info@nodewave.net'
const { copy: copyEmail, copied: emailCopied } = useClipboard({
  source: CONTACT_EMAIL,
})

const nairobiTime = ref('')
let clockTimer: ReturnType<typeof setInterval> | null = null

function updateNairobiClock() {
  try {
    nairobiTime.value = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Africa/Nairobi',
      hour12: false,
    }).format(new Date())
  } catch {
    nairobiTime.value = ''
  }
}

onMounted(() => {
  updateNairobiClock()
  clockTimer = setInterval(updateNairobiClock, 30_000)
})

onBeforeUnmount(() => {
  if (clockTimer) {
    clearInterval(clockTimer)
  }
})

const turnstileToken = ref('')
const turnstileRef = ref<{ reset?: () => void } | null>(null)
const submitting = ref(false)
const submitError = ref('')
const submissionReceipt = ref<{
  referenceId: string
  receivedAt: string
} | null>(null)

function resetForm() {
  state.name = ''
  state.email = ''
  state.subject = 'general'
  state.organization = ''
  state.message = ''
  state.website = ''
  submitError.value = ''
  submissionReceipt.value = null
  turnstileToken.value = ''
  turnstileRef.value?.reset?.()
}

async function onSubmit(event: FormSubmitEvent<ContactFormState>) {
  if (submitting.value)
    return

  if (!turnstileToken.value) {
    submitError.value = 'Please complete the security verification before submitting.'
    return
  }

  submitting.value = true
  submitError.value = ''

  try {
    const response = await $fetch<{
      ok: boolean
      referenceId?: string
      receivedAt: string
    }>('/api/contact', {
      method: 'POST',
      body: {
        ...event.data,
        turnstileToken: turnstileToken.value,
      },
    })

    submissionReceipt.value = {
      referenceId: response.referenceId || 'NW-RECEIVED',
      receivedAt: response.receivedAt,
    }
  } catch (err: any) {
    submitError.value
      = err?.data?.statusMessage
        || err?.statusMessage
        || 'Unable to send your message at this time. Please try again later.'
    turnstileToken.value = ''
    turnstileRef.value?.reset?.()
  } finally {
    submitting.value = false
  }
}

function formatReceiptTime(iso: string): string {
  try {
    return `${new Intl.DateTimeFormat('en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Africa/Nairobi',
    }).format(new Date(iso))} EAT`
  } catch {
    return iso
  }
}
</script>

<template>
  <UContainer class="max-w-6xl py-10 sm:py-14">
    <UPage>
      <UPageHeader
        headline="Contact"
        title="Contact Us"
        description="Send article proposals, technical corrections, or engineering inquiries to the NodeWave team."
        :ui="{
          root: 'border-(--app-border) pb-8',
          headline: 'font-mono text-xs uppercase tracking-widest text-primary',
          title: 'font-display text-3xl sm:text-4xl font-bold text-highlighted tracking-tight',
          description: 'font-serif text-base sm:text-[17px] text-muted max-w-2xl leading-relaxed',
        }"
      >
        <template #links>
          <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xs border border-(--app-border) bg-(--app-surface-subtle)/80 font-mono text-xs text-muted">
            <UIcon
              name="i-lucide-clock"
              class="size-3.5 text-primary"
              aria-hidden="true"
            />
            <ClientOnly>
              <span>Nairobi: {{ nairobiTime ? `${nairobiTime} ` : '' }}EAT (UTC+3)</span>
              <template #fallback>
                <span>Nairobi: EAT (UTC+3)</span>
              </template>
            </ClientOnly>
          </div>
        </template>
      </UPageHeader>

      <UPageBody class="mt-8 sm:mt-10">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <!-- Left Column: Contact Form -->
          <section
            aria-labelledby="contact-form-heading"
            class="lg:col-span-7 rounded-xs border border-(--app-border) bg-(--app-surface-subtle)/75 dark:bg-(--app-surface-subtle)/85 overflow-hidden"
          >
            <div class="px-6 sm:px-8 py-3.5 border-b border-(--app-border) bg-(--app-bg)/60 flex items-center justify-between gap-3">
              <h2
                id="contact-form-heading"
                class="font-mono text-xs font-semibold uppercase tracking-wider text-highlighted"
              >
                {{ submissionReceipt ? 'Submission Confirmation' : 'Contact Form' }}
              </h2>

              <span class="font-mono text-[11px] text-muted">
                {{ submissionReceipt ? submissionReceipt.referenceId : 'Required fields are marked *' }}
              </span>
            </div>

            <div class="p-6 sm:p-8">
              <!-- Confirmation Receipt -->
              <div
                v-if="submissionReceipt"
                role="status"
                aria-live="polite"
                class="space-y-6"
              >
                <div class="flex items-start gap-4 pb-6 border-b border-(--app-border)">
                  <div class="size-10 rounded-xs border border-primary/40 bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                    <UIcon
                      name="i-lucide-check"
                      class="size-5 text-primary"
                      aria-hidden="true"
                    />
                  </div>
                  <div class="space-y-1.5">
                    <p class="font-mono text-xs uppercase tracking-wider text-primary">
                      Reference: {{ submissionReceipt.referenceId }}
                    </p>
                    <h3 class="font-display text-2xl font-bold text-highlighted">
                      Message Received
                    </h3>
                    <p class="text-sm text-muted leading-relaxed">
                      Thank you for contacting {{ siteName }}. A copy of your message has been sent to
                      <span class="font-mono text-xs text-highlighted bg-(--app-bg) px-1.5 py-0.5 rounded-xs border border-(--app-border)">{{ state.email }}</span>.
                      We review inquiries Monday through Friday and respond within 24 to 48 hours (EAT).
                    </p>
                  </div>
                </div>

                <dl class="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
                  <div class="p-3.5 rounded-xs border border-(--app-border) bg-(--app-bg)/60">
                    <dt class="font-mono text-[10px] uppercase tracking-wider text-muted">
                      Reference ID
                    </dt>
                    <dd class="mt-1 font-mono font-semibold text-highlighted">
                      {{ submissionReceipt.referenceId }}
                    </dd>
                  </div>

                  <div class="p-3.5 rounded-xs border border-(--app-border) bg-(--app-bg)/60">
                    <dt class="font-mono text-[10px] uppercase tracking-wider text-muted">
                      Subject
                    </dt>
                    <dd class="mt-1 font-medium text-highlighted truncate">
                      {{ selectedTopic.shortLabel }}
                    </dd>
                  </div>

                  <div class="p-3.5 rounded-xs border border-(--app-border) bg-(--app-bg)/60">
                    <dt class="font-mono text-[10px] uppercase tracking-wider text-muted">
                      Submitted
                    </dt>
                    <dd class="mt-1 font-mono text-highlighted">
                      {{ formatReceiptTime(submissionReceipt.receivedAt) }}
                    </dd>
                  </div>
                </dl>

                <div class="pt-2 flex flex-wrap items-center gap-3">
                  <UButton
                    type="button"
                    color="primary"
                    variant="solid"
                    size="md"
                    icon="i-lucide-plus"
                    class="rounded-xs font-mono text-xs uppercase tracking-wider"
                    @click="resetForm"
                  >
                    Send Another Message
                  </UButton>

                  <UButton
                    to="/blogs"
                    color="neutral"
                    variant="outline"
                    size="md"
                    icon="i-lucide-book-open"
                    class="rounded-xs font-mono text-xs uppercase tracking-wider"
                  >
                    Browse Articles
                  </UButton>
                </div>
              </div>

              <!-- Active Form -->
              <UForm
                v-else
                :schema="contactFormSchema"
                :state="state"
                class="space-y-6"
                @submit="onSubmit"
              >
                <!-- Honeypot Field -->
                <div
                  class="hidden"
                  aria-hidden="true"
                >
                  <label for="contact-website">Website</label>
                  <input
                    id="contact-website"
                    v-model="state.website"
                    type="text"
                    name="website"
                    tabindex="-1"
                    autocomplete="off"
                  >
                </div>

                <!-- Section 1: Subject Selection -->
                <UFormField
                  name="subject"
                  class="space-y-2.5"
                >
                  <template #label>
                    <span class="font-mono text-xs uppercase tracking-wider text-muted">
                      1. Subject *
                    </span>
                  </template>

                  <div
                    role="radiogroup"
                    aria-label="Inquiry Subject"
                    class="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                  >
                    <button
                      v-for="option in topicOptions"
                      :key="option.value"
                      type="button"
                      role="radio"
                      :aria-checked="state.subject === option.value"
                      class="group text-left p-3 rounded-xs border transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      :class="state.subject === option.value
                        ? 'border-primary bg-primary/10 dark:bg-primary/12'
                        : 'border-(--app-border) bg-(--app-bg)/55 hover:bg-(--app-surface-hover) hover:border-primary/40'"
                      @click="state.subject = option.value"
                    >
                      <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2 min-w-0">
                          <UIcon
                            :name="option.icon"
                            class="size-3.5 shrink-0 transition-colors"
                            :class="state.subject === option.value ? 'text-primary' : 'text-muted group-hover:text-highlighted'"
                            aria-hidden="true"
                          />
                          <span
                            class="text-xs font-semibold truncate"
                            :class="state.subject === option.value ? 'text-highlighted' : 'text-highlighted/85'"
                          >
                            {{ option.label }}
                          </span>
                        </div>

                        <span
                          class="size-3.5 rounded-full border flex items-center justify-center shrink-0"
                          :class="state.subject === option.value
                            ? 'border-primary bg-primary'
                            : 'border-(--app-border) group-hover:border-primary/50'"
                        >
                          <span
                            v-if="state.subject === option.value"
                            class="size-1.5 rounded-full bg-white dark:bg-neutral-950"
                          />
                        </span>
                      </div>
                      <p class="mt-1.5 text-[11px] text-muted leading-snug line-clamp-2">
                        {{ option.description }}
                      </p>
                    </button>
                  </div>
                </UFormField>

                <!-- Section 2: Contact Details -->
                <div class="pt-4 border-t border-(--app-border) space-y-4">
                  <p class="font-mono text-xs uppercase tracking-wider text-muted">
                    2. Contact Details
                  </p>

                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <UFormField
                      label="Full Name"
                      name="name"
                      required
                    >
                      <UInput
                        v-model="state.name"
                        placeholder="Jane Doe"
                        autocomplete="name"
                        icon="i-lucide-user"
                        class="w-full"
                        :ui="{ base: 'rounded-xs bg-(--app-bg)/60' }"
                      />
                    </UFormField>

                    <UFormField
                      label="Email Address"
                      name="email"
                      required
                    >
                      <UInput
                        v-model="state.email"
                        type="email"
                        placeholder="jane@example.com"
                        autocomplete="email"
                        icon="i-lucide-mail"
                        class="w-full"
                        :ui="{ base: 'rounded-xs bg-(--app-bg)/60' }"
                      />
                    </UFormField>
                  </div>

                  <UFormField
                    label="Organization (Optional)"
                    name="organization"
                  >
                    <UInput
                      v-model="state.organization"
                      placeholder="Company, institution, or project"
                      autocomplete="organization"
                      icon="i-lucide-building-2"
                      class="w-full"
                      :ui="{ base: 'rounded-xs bg-(--app-bg)/60' }"
                    />
                  </UFormField>
                </div>

                <!-- Section 3: Message -->
                <div class="pt-4 border-t border-(--app-border) space-y-3">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-xs uppercase tracking-wider text-muted">
                      3. Message *
                    </span>
                    <span
                      class="font-mono text-[11px]"
                      :class="messageLength > 3800 ? 'text-amber-500' : 'text-muted/80'"
                    >
                      {{ messageLength }} / 4000
                    </span>
                  </div>

                  <UFormField name="message">
                    <UTextarea
                      v-model="state.message"
                      :rows="6"
                      :placeholder="selectedTopic.placeholder"
                      class="w-full"
                      :ui="{ base: 'rounded-xs bg-(--app-bg)/60 leading-relaxed' }"
                    />
                  </UFormField>
                </div>

                <!-- Error Alert -->
                <div
                  v-if="submitError"
                  role="alert"
                  class="p-3.5 rounded-xs border border-red-500/40 bg-red-500/10 text-xs text-red-600 dark:text-red-400 flex items-start gap-2.5"
                >
                  <UIcon
                    name="i-lucide-alert-circle"
                    class="size-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{{ submitError }}</span>
                </div>

                <!-- Verification and Submit -->
                <div class="pt-4 border-t border-(--app-border) flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div class="min-h-16.25 flex items-center">
                    <ClientOnly>
                      <NuxtTurnstile
                        ref="turnstileRef"
                        v-model="turnstileToken"
                      />
                      <template #fallback>
                        <div class="h-16.25 w-75 rounded-xs border border-(--app-border) bg-(--app-bg)/45" />
                      </template>
                    </ClientOnly>
                  </div>

                  <UButton
                    type="submit"
                    color="primary"
                    variant="solid"
                    size="lg"
                    :loading="submitting"
                    :disabled="submitting"
                    trailing-icon="i-lucide-arrow-right"
                    class="rounded-xs font-mono text-xs font-semibold uppercase tracking-wider justify-center px-6 shrink-0"
                  >
                    Send Message
                  </UButton>
                </div>
              </UForm>
            </div>
          </section>

          <!-- Right Column: Contact Information and Guidelines -->
          <aside class="lg:col-span-5 space-y-6 lg:sticky lg:top-[calc(var(--ui-header-height)+1.5rem)]">
            <!-- Direct Contact Card -->
            <div class="rounded-xs border border-(--app-border) bg-(--app-surface-subtle)/75 dark:bg-(--app-surface-subtle)/85 overflow-hidden">
              <div class="px-6 py-3.5 border-b border-(--app-border) bg-(--app-bg)/60 flex items-center justify-between">
                <h2 class="font-mono text-xs font-semibold uppercase tracking-wider text-highlighted">
                  Direct Contact
                </h2>
                <UIcon
                  name="i-lucide-mail"
                  class="size-3.5 text-primary/80"
                  aria-hidden="true"
                />
              </div>

              <div class="p-6 space-y-5">
                <div class="p-3.5 rounded-xs border border-(--app-border) bg-(--app-bg)/60 flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <p class="font-mono text-[10px] uppercase tracking-wider text-muted">
                      Email Address
                    </p>
                    <a
                      :href="`mailto:${CONTACT_EMAIL}`"
                      class="mt-0.5 block font-mono text-xs sm:text-sm font-medium text-primary hover:underline truncate"
                    >
                      {{ CONTACT_EMAIL }}
                    </a>
                  </div>

                  <UButton
                    type="button"
                    color="neutral"
                    variant="ghost"
                    size="xs"
                    :icon="emailCopied ? 'i-lucide-check' : 'i-lucide-copy'"
                    class="rounded-xs border border-(--app-border) bg-(--app-surface-subtle) hover:bg-(--app-surface-hover) font-mono text-[10px] uppercase tracking-wider shrink-0"
                    @click="copyEmail(CONTACT_EMAIL)"
                  >
                    {{ emailCopied ? 'Copied' : 'Copy' }}
                  </UButton>
                </div>

                <dl class="grid grid-cols-2 gap-3.5 text-xs">
                  <div class="p-3.5 rounded-xs border border-(--app-border) bg-(--app-bg)/45">
                    <dt class="font-mono text-[10px] uppercase tracking-wider text-muted flex items-center gap-1.5">
                      <UIcon
                        name="i-lucide-map-pin"
                        class="size-3 text-primary"
                        aria-hidden="true"
                      />
                      Location
                    </dt>
                    <dd class="mt-1.5 font-medium text-highlighted">
                      Nairobi, Kenya
                    </dd>
                  </div>

                  <div class="p-3.5 rounded-xs border border-(--app-border) bg-(--app-bg)/45">
                    <dt class="font-mono text-[10px] uppercase tracking-wider text-muted flex items-center gap-1.5">
                      <UIcon
                        name="i-lucide-timer"
                        class="size-3 text-primary"
                        aria-hidden="true"
                      />
                      Response Time
                    </dt>
                    <dd class="mt-1.5 font-medium text-highlighted">
                      24 to 48 Hours
                    </dd>
                  </div>
                </dl>

                <div class="pt-1 flex items-center justify-between gap-2 text-xs border-t border-(--app-border)">
                  <NuxtLink
                    to="/authors"
                    class="inline-flex items-center gap-1.5 py-2 font-mono text-[11px] text-muted hover:text-primary transition-colors"
                  >
                    <UIcon
                      name="i-lucide-users"
                      class="size-3.5"
                      aria-hidden="true"
                    />
                    Authors
                  </NuxtLink>

                  <a
                    href="/rss.xml"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1.5 py-2 font-mono text-[11px] text-muted hover:text-primary transition-colors"
                  >
                    <UIcon
                      name="i-lucide-rss"
                      class="size-3.5"
                      aria-hidden="true"
                    />
                    RSS Feed
                  </a>
                </div>
              </div>
            </div>

            <!-- Submission Guidelines Card -->
            <div class="rounded-xs border border-(--app-border) bg-(--app-surface-subtle)/75 dark:bg-(--app-surface-subtle)/85 overflow-hidden">
              <div class="px-6 py-3.5 border-b border-(--app-border) bg-(--app-bg)/60 flex items-center justify-between">
                <h2 class="font-mono text-xs font-semibold uppercase tracking-wider text-highlighted">
                  Submission Guidelines
                </h2>
                <UIcon
                  name="i-lucide-book-marked"
                  class="size-3.5 text-primary/80"
                  aria-hidden="true"
                />
              </div>

              <ol class="p-6 space-y-4 text-xs sm:text-[13px] text-muted leading-relaxed">
                <li class="flex items-start gap-3">
                  <span class="font-mono text-[11px] font-semibold text-primary px-1.5 py-0.5 rounded-xs border border-primary/30 bg-primary/10 shrink-0">
                    01
                  </span>
                  <div>
                    <strong class="block font-semibold text-highlighted">Article Proposals</strong>
                    <span class="mt-0.5 block">Include a proposed title, intended audience, and a structured outline of the topic.</span>
                  </div>
                </li>

                <li class="flex items-start gap-3">
                  <span class="font-mono text-[11px] font-semibold text-primary px-1.5 py-0.5 rounded-xs border border-primary/30 bg-primary/10 shrink-0">
                    02
                  </span>
                  <div>
                    <strong class="block font-semibold text-highlighted">Technical Corrections</strong>
                    <span class="mt-0.5 block">Reference the article URL, section heading, and details of the issue.</span>
                  </div>
                </li>

                <li class="flex items-start gap-3">
                  <span class="font-mono text-[11px] font-semibold text-primary px-1.5 py-0.5 rounded-xs border border-primary/30 bg-primary/10 shrink-0">
                    03
                  </span>
                  <div>
                    <strong class="block font-semibold text-highlighted">Engineering Inquiries</strong>
                    <span class="mt-0.5 block">Provide the project scope, technical requirements, and expected schedule.</span>
                  </div>
                </li>
              </ol>
            </div>
          </aside>
        </div>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
