import React, { useEffect, useRef, useState } from 'react'
import {
  FileText,
  Loader2,
  MessageSquare,
  Paperclip,
  Send,
  CheckCheck,
  ExternalLink,
} from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { getSignedFileUrl, requireSupabase, supabase, uploadPrivateFile } from '@/lib/supabase'
import { cn, formatRelativeTime, getInitials } from '@/lib/utils'
import type { Mentorship, Message, Profile } from '@/types/database'

export function MessagesWorkspace() {
  const { user, profile } = useAuth()
  const [partners, setPartners] = useState<Profile[]>([])
  const [selectedPartner, setSelectedPartner] = useState<Profile | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [loadingPartners, setLoadingPartners] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!user || !profile || !supabase) {
      setLoadingPartners(false)
      return
    }
    const client = supabase

    const fetchPartners = async () => {
      setLoadingPartners(true)
      const col = profile.role === 'student' ? 'student_id' : 'mentor_id'
      const partnerJoin =
        profile.role === 'student'
          ? 'mentor:profiles!mentorships_mentor_id_fkey(*)'
          : 'student:profiles!mentorships_student_id_fkey(*)'

      const { data, error } = await client
        .from('mentorships')
        .select(`id, status, ${partnerJoin}`)
        .eq(col, user.id)
        .order('created_at', { ascending: false })

      if (error) {
        toast.error(error.message)
      } else if (data) {
        const mapped = (data as unknown as Mentorship[])
          .map((m) => (profile.role === 'student' ? m.mentor : m.student))
          .filter((p): p is Profile => Boolean(p))

        const unique = Array.from(new Map(mapped.map((p) => [p.id, p])).values())
        setPartners(unique)
        if (unique.length > 0) {
          setSelectedPartner((prev) => prev ?? unique[0])
        }
      }
      setLoadingPartners(false)
    }

    fetchPartners()
  }, [user, profile])

  useEffect(() => {
    if (!user || !selectedPartner || !supabase) return
    const client = supabase

    const loadConversation = async () => {
      setLoadingMessages(true)
      const { data, error } = await client
        .from('messages')
        .select('*')
        .or(
          `and(sender_id.eq.${user.id},receiver_id.eq.${selectedPartner.id}),and(sender_id.eq.${selectedPartner.id},receiver_id.eq.${user.id})`
        )
        .order('created_at', { ascending: true })

      if (error) {
        toast.error(error.message)
      } else {
        setMessages((data as Message[]) ?? [])
        // Mark incoming unread messages as read
        await client
          .from('messages')
          .update({ read_at: new Date().toISOString() })
          .eq('sender_id', selectedPartner.id)
          .eq('receiver_id', user.id)
          .is('read_at', null)
      }
      setLoadingMessages(false)
    }

    loadConversation()

    const channel = client
      .channel(`chat:${user.id}:${selectedPartner.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        async (payload) => {
          const msg = payload.new as Message
          const belongs =
            (msg.sender_id === user.id && msg.receiver_id === selectedPartner.id) ||
            (msg.sender_id === selectedPartner.id && msg.receiver_id === user.id)
          if (!belongs) return

          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]))

          if (msg.receiver_id === user.id && !msg.read_at) {
            await client
              .from('messages')
              .update({ read_at: new Date().toISOString() })
              .eq('id', msg.id)
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages' },
        (payload) => {
          const updated = payload.new as Message
          setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)))
        }
      )
      .subscribe()

    return () => {
      client.removeChannel(channel)
    }
  }, [user, selectedPartner])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = async (
    content: string,
    attachment?: { path: string; name: string }
  ) => {
    if (!user || !selectedPartner) return
    const trimmed = content.trim()
    if (!trimmed && !attachment) return

    setSending(true)
    try {
      const client = requireSupabase()
      const { data, error } = await client
        .from('messages')
        .insert({
          sender_id: user.id,
          receiver_id: selectedPartner.id,
          content: trimmed || `Shared file: ${attachment?.name}`,
          attachment_url: attachment?.path ?? null,
          attachment_name: attachment?.name ?? null,
        })
        .select()
        .single()

      if (error) throw error
      if (data) {
        const created = data as Message
        setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]))
      }
      setText('')

      // Best-effort notification
      await client.rpc('create_notification_for_user', {
        p_user_id: selectedPartner.id,
        p_title: `New message from ${profile?.full_name ?? 'your mentorship partner'}`,
        p_description: (trimmed || attachment?.name || '').slice(0, 100),
        p_link: profile?.role === 'student' ? '/mentor/messages' : '/student/messages',
      })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send message')
    } finally {
      setSending(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    sendMessage(text)
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    setUploading(true)
    try {
      const uploaded = await uploadPrivateFile('attachments', user.id, file)
      await sendMessage(text || `Shared attachment: ${uploaded.name}`, uploaded)
      toast.success('File uploaded and shared')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to upload file')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const handleOpenAttachment = async (path: string) => {
    try {
      const url = await getSignedFileUrl('attachments', path)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to open file')
    }
  }

  if (loadingPartners) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  if (partners.length === 0) {
    return (
      <EmptyState
        icon={MessageSquare}
        title="No active mentorship conversations"
        description={
          profile?.role === 'student'
            ? 'Once a mentor accepts your mentorship request, you can message them here in real time.'
            : 'Accept an incoming student mentorship request to start chatting and sharing resources.'
        }
      />
    )
  }

  return (
    <Card className="grid h-[calc(100vh-11rem)] min-h-[520px] grid-cols-1 overflow-hidden md:grid-cols-12">
      {/* Partner list */}
      <div className="border-b border-border md:col-span-4 md:border-b-0 md:border-r">
        <div className="border-b border-border px-4 py-3">
          <p className="text-sm font-semibold">Conversations</p>
          <p className="text-xs text-muted-foreground">
            {partners.length} active mentorship{partners.length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="max-h-48 overflow-y-auto md:max-h-[calc(100%-60px)]">
          {partners.map((p) => {
            const active = selectedPartner?.id === p.id
            return (
              <button
                key={p.id}
                onClick={() => setSelectedPartner(p)}
                className={cn(
                  'flex w-full items-center gap-3 border-b border-border/60 px-4 py-3 text-left transition-colors hover:bg-secondary/60',
                  active && 'bg-primary/10'
                )}
              >
                <Avatar className="h-9 w-9">
                  <AvatarImage src={p.avatar_url ?? undefined} alt={p.full_name} />
                  <AvatarFallback>{getInitials(p.full_name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{p.full_name}</p>
                  <p className="truncate text-xs capitalize text-muted-foreground">{p.role}</p>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Chat pane */}
      <div className="flex flex-col md:col-span-8">
        {selectedPartner ? (
          <>
            <div className="flex items-center gap-3 border-b border-border px-5 py-3">
              <Avatar className="h-9 w-9">
                <AvatarImage
                  src={selectedPartner.avatar_url ?? undefined}
                  alt={selectedPartner.full_name}
                />
                <AvatarFallback>{getInitials(selectedPartner.full_name)}</AvatarFallback>
              </Avatar>
              <div>
                <p className="text-sm font-semibold">{selectedPartner.full_name}</p>
                <p className="text-xs text-muted-foreground">{selectedPartner.email}</p>
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
              {loadingMessages ? (
                <div className="flex h-full items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground">
                  <MessageSquare className="mb-2 h-7 w-7 opacity-40" />
                  Say hello to start your mentorship conversation.
                </div>
              ) : (
                messages.map((msg) => {
                  const mine = msg.sender_id === user?.id
                  return (
                    <div
                      key={msg.id}
                      className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}
                    >
                      <div
                        className={cn(
                          'max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-subtle',
                          mine
                            ? 'bg-primary text-primary-foreground rounded-br-sm'
                            : 'bg-secondary text-foreground rounded-bl-sm'
                        )}
                      >
                        <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                        {msg.attachment_url && (
                          <button
                            onClick={() => handleOpenAttachment(msg.attachment_url!)}
                            className={cn(
                              'mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium underline-offset-2 hover:underline',
                              mine
                                ? 'bg-white/15 text-white'
                                : 'bg-background/80 text-primary'
                            )}
                          >
                            <FileText className="h-3.5 w-3.5" />
                            {msg.attachment_name || 'View Attachment'}
                            <ExternalLink className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                        <span>{formatRelativeTime(msg.created_at)}</span>
                        {mine && (
                          <CheckCheck
                            className={cn(
                              'h-3 w-3',
                              msg.read_at ? 'text-primary' : 'text-muted-foreground/50'
                            )}
                          />
                        )}
                      </div>
                    </div>
                  )
                })
              )}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 border-t border-border p-3 sm:p-4"
            >
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                onChange={handleFileChange}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={uploading || sending}
                onClick={() => fileRef.current?.click()}
                title="Share document or file"
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Paperclip className="h-4 w-4" />
                )}
              </Button>
              <Input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write a message or paste a link..."
                disabled={sending}
              />
              <Button type="submit" disabled={sending || !text.trim()}>
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </form>
          </>
        ) : null}
      </div>
    </Card>
  )
}
