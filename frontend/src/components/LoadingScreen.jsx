export default function LoadingScreen({ message = 'Loading...' }) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
      <div className="w-11 h-11 rounded-full border-4 border-brand-100 border-t-brand-600 animate-spin" />
      <p className="text-sm font-semibold text-ink-600">{message}</p>
    </div>
  )
}
