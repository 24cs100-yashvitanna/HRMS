import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex max-w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-bold leading-none transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/20 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 active:translate-y-px active:scale-[0.985] [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 [&>span]:truncate",
  {
    variants: {
      variant: {
        default:
          "border border-primary/20 bg-gradient-to-b from-primary to-blue-600 text-primary-foreground shadow-[0_8px_18px_hsl(var(--primary)/0.20)] hover:-translate-y-0.5 hover:from-primary/95 hover:to-blue-600/95 hover:shadow-[0_12px_26px_hsl(var(--primary)/0.27)]",
        destructive:
          "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        outline:
          "border border-input bg-card/90 shadow-[0_1px_2px_hsl(224_40%_14%/0.05)] hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/[0.065] hover:text-primary hover:shadow-[0_6px_16px_hsl(224_40%_14%/0.08)]",
        secondary:
          "bg-secondary/85 text-secondary-foreground shadow-sm hover:bg-secondary",
        ghost: "hover:bg-primary/[0.075] hover:text-primary",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-4 py-2",
        sm: "h-9 rounded-lg px-3 text-xs",
        lg: "h-12 rounded-xl px-8",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

const Button = React.forwardRef(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : "button"
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      ref={ref}
      {...props} />
  );
})
Button.displayName = "Button"

export { Button, buttonVariants }
