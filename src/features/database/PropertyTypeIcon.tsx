import { Calendar, Hash, List, SquareCheck, Type } from "lucide-react";
import type { PropertyType } from "@/domain/database/PropertyType";

export const PropertyTypeIcon = ({ type }: { type: PropertyType }) => {
  const className = "h-3.5 w-3.5 shrink-0 text-muted-foreground";
  switch (type) {
    case "text":
      return <Type className={className} />;
    case "number":
      return <Hash className={className} />;
    case "select":
      return <List className={className} />;
    case "date":
      return <Calendar className={className} />;
    case "checkbox":
      return <SquareCheck className={className} />;
  }
};
