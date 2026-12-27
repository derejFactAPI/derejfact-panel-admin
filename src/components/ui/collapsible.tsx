import { Collapsible as Primitivo } from "radix-ui"
import * as React from "react"

function Collapsible(props: React.ComponentProps<typeof Primitivo.Root>) {
  return <Primitivo.Root data-slot="collapsible" {...props} />
}

function CollapsibleTrigger(props: React.ComponentProps<typeof Primitivo.CollapsibleTrigger>) {
  return <Primitivo.CollapsibleTrigger data-slot="collapsible-trigger" {...props} />
}

function CollapsibleContent(props: React.ComponentProps<typeof Primitivo.CollapsibleContent>) {
  return <Primitivo.CollapsibleContent data-slot="collapsible-content" {...props} />
}

export { Collapsible, CollapsibleContent, CollapsibleTrigger }
