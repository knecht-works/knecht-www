const calloutBase = [
  'border-0 text-highlighted dark:text-highlighted',
  '[&_a]:text-highlighted [&_a]:border-b-0 [&_a]:underline [&_a]:underline-offset-2 [&_a]:hover:border-transparent [&_a]:hover:opacity-80',
  '[&_code]:bg-black/25 [&_code]:text-highlighted dark:[&_code]:text-highlighted [&_code]:border-default',
  '[&_a]:hover:[&>code]:border-accented [&_a]:hover:[&>code]:text-highlighted [&_a]:focus-visible:[&>code]:border-accented [&_a]:focus-visible:[&>code]:text-highlighted',
  '[&>ul]:marker:text-highlighted/60'
].join(' ')

export default defineAppConfig({
  ui: {
    colors: {
      primary: 'lime',
      success: 'lime',
      neutral: 'zinc'
    },
    alert: {
      slots: {
        root: 'px-4 py-3 gap-3',
        icon: 'size-4.5 mt-px',
        description: 'opacity-100 text-highlighted [&_a]:text-highlighted [&_a]:underline [&_a]:underline-offset-2 [&_a]:transition-opacity [&_a]:hover:opacity-80'
      },
      compoundVariants: [
        { color: 'primary', variant: ['soft', 'subtle'], class: { root: 'bg-(--primary-bg) text-highlighted ring-0', icon: 'text-primary' } },
        { color: 'success', variant: ['soft', 'subtle'], class: { root: 'bg-(--primary-bg) text-highlighted ring-0', icon: 'text-primary' } },
        { color: 'info', variant: ['soft', 'subtle'], class: { root: 'bg-(--status-info-bg) text-highlighted ring-0', icon: 'text-(--status-info)' } },
        { color: 'warning', variant: ['soft', 'subtle'], class: { root: 'bg-(--status-amber-bg) text-highlighted ring-0', icon: 'text-(--status-amber)' } },
        { color: 'error', variant: ['soft', 'subtle'], class: { root: 'bg-(--status-error-bg) text-highlighted ring-0', icon: 'text-(--status-error)' } },
        { color: 'neutral', variant: ['soft', 'subtle'], class: { root: 'bg-elevated text-highlighted ring-0', icon: 'text-highlighted' } }
      ]
    },
    prose: {
      callout: {
        slots: {
          base: 'rounded-lg has-[>.start-4]:ps-11.5',
          icon: 'size-4.5 absolute start-4 top-3.75 me-0'
        },
        variants: {
          color: {
            primary: { base: `bg-(--primary-bg) ${calloutBase}`, icon: 'text-primary', externalIcon: 'text-highlighted/70' },
            secondary: { base: `bg-(--status-info-bg) ${calloutBase}`, icon: 'text-(--status-info)', externalIcon: 'text-highlighted/70' },
            success: { base: `bg-(--primary-bg) ${calloutBase}`, icon: 'text-primary', externalIcon: 'text-highlighted/70' },
            info: { base: `bg-(--status-info-bg) ${calloutBase}`, icon: 'text-(--status-info)', externalIcon: 'text-highlighted/70' },
            warning: { base: `bg-(--status-amber-bg) ${calloutBase}`, icon: 'text-(--status-amber)', externalIcon: 'text-highlighted/70' },
            error: { base: `bg-(--status-error-bg) ${calloutBase}`, icon: 'text-(--status-error)', externalIcon: 'text-highlighted/70' },
            neutral: { base: `bg-elevated ${calloutBase}`, icon: 'text-highlighted', externalIcon: 'text-highlighted/70' }
          },
          to: {
            true: 'border-0 hover:brightness-110'
          }
        }
      },
      img: {
        slots: {
          base: 'rounded-lg border border-default shadow-panel',
          zoomedImage: 'rounded-lg border border-default w-auto! h-full!'
        }
      },
      table: {
        slots: {
          root: 'slider-scrollbar relative -mx-(--container-margin-x) my-3 overflow-x-auto px-(--container-margin-x) py-5 border-0',
          base: 'w-full border-separate border-spacing-0 rounded-md text-left'
        }
      },
      thead: {
        base: 'bg-transparent'
      },
      tbody: {
        base: ''
      },
      tr: {
        base: '[&>td]:transition-colors [&:nth-child(even)>td]:bg-elevated/40 [&:first-child>th:first-child]:rounded-tl-md [&:first-child>th:last-child]:rounded-tr-md [&:last-child>td:first-child]:rounded-bl-md [&:last-child>td:last-child]:rounded-br-md border-0!'
      },
      th: {
        base: 'bg-elevated px-5 py-3.5 text-sm leading-relaxed text-elevated'
      },
      td: {
        base: 'border-default first:border-e px-5 py-3.5 text-sm leading-relaxed text-muted first:font-medium first:text-highlighted'
      },
      pre: {
        slots: {
          header: 'border-default',
          base: 'border-default bg-elevated shadow-panel'
        }
      },
      code: {
        variants: {
          color: {
            neutral: 'border-default bg-elevated'
          }
        }
      }
    },
    input: {
      variants: {
        size: {
          lg: {
            base: 'px-3 py-2.5 text-base/5 gap-2'
          }
        },
        variant: {
          outline: 'bg-elevated'
        }
      }
    },
    select: {
      slots: {
        base: 'cursor-pointer'
      },
      variants: {
        size: {
          lg: {
            base: 'px-3 py-2.5 text-sm/5 gap-2'
          }
        },
        variant: {
          outline: 'bg-elevated'
        }
      }
    },
    contentNavigation: {
      slots: {
        link: 'py-1',
        itemWithChildren: 'data-[state=open]:mb-1'
      }
    },
    button: {
      slots: {
        base: 'rounded-lg cursor-pointer'
      },
      variants: {
        size: {
          lg: {
            base: 'px-5 py-2.5 text-sm'
          }
        }
      }
    }
  }
})
