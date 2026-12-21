interface Props {
  an: boolean
  onAendern: (an: boolean) => void
}

/** Schieberegler mit zwei Stellungen: Ton aus oder Ton an. */
export function TonRegler({ an, onAendern }: Props) {
  return (
    <label className="inline-flex items-center gap-2 text-sm text-tinte/80">
      <span>Ton</span>
      <span className={an ? 'text-tinte/75' : 'font-medium text-tinte'}>aus</span>
      <input
        type="range"
        min={0}
        max={1}
        step={1}
        value={an ? 1 : 0}
        aria-label="Ton"
        aria-valuetext={an ? 'an' : 'aus'}
        onChange={(event) => onAendern(event.target.value === '1')}
        className="h-11 w-28 cursor-pointer accent-orange"
      />
      <span className={an ? 'font-medium text-tinte' : 'text-tinte/75'}>an</span>
    </label>
  )
}
