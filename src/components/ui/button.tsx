import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { destructiveButtonClass } from "@/lib/status";
import { cn } from "@/lib/utils";
const buttonVariants = cva(
  "inline-flex shrink-0 scroll-mb-24 items-center justify-center gap-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 md:scroll-mb-0 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-primary-hover",
        outline:
          "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
        ghost:
          "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        destructive: destructiveButtonClass,
      },
      size: {
        default: "min-h-11 px-4 py-2",
        // Visuel plus compact. Sur mobile, le pseudo-élément étend la zone
        // tactile à 44 px (32 + 6 + 6) sans agrandir le bouton.
        sm: "relative h-8 min-h-8 px-3 py-0 text-xs after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] md:after:hidden",
        icon: "size-11 p-0",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);
export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
