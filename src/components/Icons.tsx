const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

export const CheckIcon = () => <Icon d="M5 12.5l4.5 4.5L19 7" />
export const UndoIcon = () => <Icon d="M9 7L4 12l5 5M4 12h10a6 6 0 016 6" />
export const PencilIcon = () => <Icon d="M4 20l1-4L16 5l3 3L8 19l-4 1zM14 7l3 3" />
export const TrashIcon = () => <Icon d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
