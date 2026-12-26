import { Toaster as Sonner, type ToasterProps } from "sonner";

/**
 * TripsForge editorial toast theme — always uses light warm-stone palette
 * matching the site instead of inheriting Android/OS dark mode popups.
 */
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      toastOptions={{
        style: {
          background: "#faf9f6",
          color: "#17312b",
          border: "1px solid rgba(32, 43, 40, 0.14)",
          boxShadow: "0 16px 40px -18px rgba(12, 33, 29, 0.28)",
          borderRadius: "14px",
          fontSize: "13px",
          fontWeight: 500,
        },
        classNames: {
          description: "text-[#52645b]",
          actionButton: "bg-[#17312b] text-[#faf9f6]",
          cancelButton: "bg-[#efeee8] text-[#202b28]",
        },
      }}
      style={
        {
          "--normal-bg": "#faf9f6",
          "--normal-text": "#17312b",
          "--normal-border": "rgba(32, 43, 40, 0.14)",
          "--success-bg": "#eef5f0",
          "--success-text": "#17312b",
          "--success-border": "rgba(23, 49, 43, 0.2)",
          "--info-bg": "#faf9f6",
          "--info-text": "#17312b",
          "--info-border": "rgba(32, 43, 40, 0.16)",
          "--warning-bg": "#fbf5eb",
          "--warning-text": "#7a5322",
          "--warning-border": "rgba(122, 83, 34, 0.2)",
          "--error-bg": "#f9ecea",
          "--error-text": "#9f3a2b",
          "--error-border": "rgba(159, 58, 43, 0.22)",
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };
