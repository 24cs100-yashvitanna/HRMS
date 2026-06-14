import * as React from "react"

import { cn } from "@/lib/utils"

const Textarea = React.forwardRef(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[92px] w-full rounded-lg border border-input bg-card/85 px-3.5 py-2.5 text-base font-medium leading-7 text-foreground shadow-[0_1px_2px_hsl(224_40%_14%/0.045),inset_0_1px_0_hsl(0_0%_100%/0.72)] transition-all placeholder:text-muted-foreground/75 hover:border-primary/40 hover:bg-card focus-visible:border-primary/60 focus-visible:bg-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        className
      )}
      ref={ref}
      {...props} />
  );
})
Textarea.displayName = "Textarea"

export { Textarea }
