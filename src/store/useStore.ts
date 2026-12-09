import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { normalizeName } from '../lib/eventUtils';

export interface Guest {
  id: string;
  name: string;
  email: string;
  phone: string;
  rsvp: 'pending' | 'confirmed' | 'declined';
  plusOne: boolean;
  plusOneName?: string;
  table?: string;
  notes?: string;
  respondedAt?: string;
  respondedVia?: 'host' | 'public';
}

export interface GiftOption {
  store: string;
  price: number;
  url: string;
}

export interface GiftItem {
  id: string;
  name: string;
  category: string;
  image: string;
  options: GiftOption[];
  received: boolean;
  receivedBy?: string;
}

export interface EventPersonalization {
  primaryColor: string;
  secondaryColor: string;
  heroImage: string;
  tagline: string;
  showGuestCount: boolean;
  showGiftList: boolean;
  showRsvp: boolean;
  showCountdown: boolean;
}

export interface Event {
  id: string;
  name: string;
  type: 'casamento' | '15 anos' | 'aniversario' | 'corporativo' | 'outro';
  date: string;
  time: string;
  venue: string;
  city: string;
  description: string;
  hosts: string;
  guests: Guest[];
  gifts: GiftItem[];
  personalization: EventPersonalization;
  createdAt: string;
  published: boolean;
  slug: string;
  publishedAt?: string;
}

export interface PublicRsvpPayload {
  name: string;
  choice: 'confirmed' | 'declined';
  email?: string;
  phone?: string;
  plusOne?: boolean;
  plusOneName?: string;
  notes?: string;
}

type NewEventInput = Omit<
  Event,
  'id' | 'createdAt' | 'guests' | 'gifts' | 'personalization' | 'published' | 'slug' | 'publishedAt'
>;

interface AppState {
  events: Event[];
  activeEventId: string | null;
  hydrated: boolean;
  lastSyncError: string | null;
  hydrate: () => Promise<void>;
  loadPublicEvent: (slug: string) => Promise<void>;
  submitPublicRsvp: (slug: string, payload: PublicRsvpPayload) => Promise<void>;
  clearSyncError: () => void;
  resetLocalState: () => void;
  createEvent: (event: NewEventInput) => Promise<string>;
  updateEvent: (id: string, updates: Partial<Event>) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;
  setActiveEvent: (id: string | null) => void;
  getActiveEvent: () => Event | undefined;
  addGuest: (eventId: string, guest: Omit<Guest, 'id'>) => Promise<void>;
  updateGuest: (eventId: string, guestId: string, updates: Partial<Guest>) => Promise<void>;
  removeGuest: (eventId: string, guestId: string) => Promise<void>;
  addGift: (eventId: string, gift: Omit<GiftItem, 'id'>) => Promise<void>;
  updateGift: (eventId: string, giftId: string, updates: Partial<GiftItem>) => Promise<void>;
  removeGift: (eventId: string, giftId: string) => Promise<void>;
  toggleGiftReceived: (eventId: string, giftId: string, receivedBy?: string) => Promise<void>;
  updatePersonalization: (eventId: string, updates: Partial<EventPersonalization>) => Promise<void>;
}

const defaultPersonalization: EventPersonalization = {
  primaryColor: '#D4A89C',
  secondaryColor: '#C47D6B',
  heroImage: '',
  tagline: 'Celebre conosco este momento especial',
  showGuestCount: true,
  showGiftList: true,
  showRsvp: true,
  showCountdown: true,
};

let idCounter = 0;
const genId = () => `${Date.now()}-${++idCounter}-${Math.random().toString(36).slice(2, 7)}`;

const migrate = (persistedState: unknown): { events: Event[]; activeEventId: string | null } => {
  const state = (persistedState ?? {}) as { events?: unknown; activeEventId?: unknown };
  const events = (Array.isArray(state.events) ? state.events : []).map((item) => {
    const event = (item ?? {}) as Partial<Event>;
    return {
      ...event,
      id: event.id ?? genId(),
      name: event.name ?? '',
      type: event.type ?? 'outro',
      date: event.date ?? '',
      time: event.time ?? '',
      venue: event.venue ?? '',
      city: event.city ?? '',
      description: event.description ?? '',
      hosts: event.hosts ?? '',
      guests: event.guests ?? [],
      gifts: event.gifts ?? [],
      personalization: { ...defaultPersonalization, ...(event.personalization ?? {}) },
      createdAt: event.createdAt ?? new Date().toISOString(),
      published: event.published ?? false,
      slug: event.slug ?? '',
    } as Event;
  });
  return {
    events,
    activeEventId: typeof state.activeEventId === 'string' ? state.activeEventId : null,
  };
};

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      events: [],
      activeEventId: null,
      hydrated: false,
      lastSyncError: null,

      clearSyncError: () => set({ lastSyncError: null }),
      resetLocalState: () => set({ events: [], activeEventId: null, hydrated: false, lastSyncError: null }),
      hydrate: async () => set({ hydrated: true, lastSyncError: null }),
      loadPublicEvent: async () => {},

      submitPublicRsvp: async (slug, payload) => {
        const event = get().events.find((item) => item.slug === slug && item.published);
        if (!event) throw new Error('Esta página não está mais disponível.');

        const normalizedName = normalizeName(payload.name);
        const respondedAt = new Date().toISOString();
        const base = {
          rsvp: payload.choice,
          plusOne: payload.plusOne ?? false,
          plusOneName: payload.plusOneName?.trim() || undefined,
          notes: payload.notes?.trim() || undefined,
          respondedAt,
          respondedVia: 'public' as const,
        };
        const existing = event.guests.find((guest) => normalizeName(guest.name) === normalizedName);
        if (existing) {
          await get().updateGuest(event.id, existing.id, {
            ...base,
            ...(payload.email?.trim() ? { email: payload.email.trim() } : {}),
            ...(payload.phone?.trim() ? { phone: payload.phone.trim() } : {}),
          });
          return;
        }
        await get().addGuest(event.id, {
          ...base,
          name: payload.name.trim(),
          email: payload.email?.trim() ?? '',
          phone: payload.phone?.trim() ?? '',
        });
      },

      createEvent: async (eventData) => {
        const id = genId();
        const event: Event = {
          ...eventData,
          id,
          guests: [],
          gifts: [],
          personalization: { ...defaultPersonalization },
          createdAt: new Date().toISOString(),
          published: false,
          slug: '',
        };
        set((state) => ({ events: [...state.events, event], activeEventId: id }));
        return id;
      },

      updateEvent: async (id, updates) => {
        set((state) => ({
          events: state.events.map((event) => (event.id === id ? { ...event, ...updates } : event)),
        }));
      },
      deleteEvent: async (id) => {
        set((state) => ({
          events: state.events.filter((event) => event.id !== id),
          activeEventId: state.activeEventId === id ? null : state.activeEventId,
        }));
      },
      setActiveEvent: (id) => set({ activeEventId: id }),
      getActiveEvent: () => get().events.find((event) => event.id === get().activeEventId),

      addGuest: async (eventId, guestData) => {
        const guest: Guest = { ...guestData, id: genId() };
        set((state) => ({
          events: state.events.map((event) =>
            event.id === eventId ? { ...event, guests: [...event.guests, guest] } : event
          ),
        }));
      },
      updateGuest: async (eventId, guestId, updates) => {
        set((state) => ({
          events: state.events.map((event) =>
            event.id === eventId
              ? { ...event, guests: event.guests.map((guest) => (guest.id === guestId ? { ...guest, ...updates } : guest)) }
              : event
          ),
        }));
      },
      removeGuest: async (eventId, guestId) => {
        set((state) => ({
          events: state.events.map((event) =>
            event.id === eventId
              ? { ...event, guests: event.guests.filter((guest) => guest.id !== guestId) }
              : event
          ),
        }));
      },

      addGift: async (eventId, giftData) => {
        const gift: GiftItem = { ...giftData, id: genId() };
        set((state) => ({
          events: state.events.map((event) =>
            event.id === eventId ? { ...event, gifts: [...event.gifts, gift] } : event
          ),
        }));
      },
      updateGift: async (eventId, giftId, updates) => {
        set((state) => ({
          events: state.events.map((event) =>
            event.id === eventId
              ? { ...event, gifts: event.gifts.map((gift) => (gift.id === giftId ? { ...gift, ...updates } : gift)) }
              : event
          ),
        }));
      },
      removeGift: async (eventId, giftId) => {
        set((state) => ({
          events: state.events.map((event) =>
            event.id === eventId
              ? { ...event, gifts: event.gifts.filter((gift) => gift.id !== giftId) }
              : event
          ),
        }));
      },
      toggleGiftReceived: async (eventId, giftId, receivedBy) => {
        set((state) => ({
          events: state.events.map((event) =>
            event.id === eventId
              ? {
                  ...event,
                  gifts: event.gifts.map((gift) =>
                    gift.id === giftId
                      ? { ...gift, received: !gift.received, receivedBy: gift.received ? undefined : receivedBy }
                      : gift
                  ),
                }
              : event
          ),
        }));
      },
      updatePersonalization: async (eventId, updates) => {
        set((state) => ({
          events: state.events.map((event) =>
            event.id === eventId
              ? { ...event, personalization: { ...event.personalization, ...updates } }
              : event
          ),
        }));
      },
    }),
    {
      name: 'festsao-storage',
      version: 1,
      migrate,
    }
  )
);

