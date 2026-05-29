"use client";

import { useState } from "react";
import { DndContext, closestCenter } from "@dnd-kit/core";

import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";

import { CSS } from "@dnd-kit/utilities";

import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

import { GripVertical, Trash } from "lucide-react";

type FlowItem = {
  id: string;
  title: string;
  content: string;
  enabled: boolean;
};

export default function FlowBuilder({ items, setItems }: { items: any[]; setItems: any }) {
  const [openId, setOpenId] = useState<string | null>(null);

  const handleDragEnd = (event: any) => {
    const { active, over } = event;

    if (!over || active.id === over.id) return;

    const oldIndex = items.findIndex((i) => i.id === active.id);
    const newIndex = items.findIndex((i) => i.id === over.id);

    setItems(arrayMove(items, oldIndex, newIndex));
  };

  return (
    <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        <div className="space-y-3">
          {items.map((item, index) => (
            <SortableItem
              key={item.id}
              item={item}
              index={index}
              openId={openId}
              setOpenId={setOpenId}
              setItems={setItems}
            />
          ))}

          <Button 
            variant="outline" 
            className="w-full border-dashed bg-transparent hover:bg-muted"
            onClick={() => {
              const newId = Date.now().toString();
              setItems([
                ...items, 
                { id: newId, title: "New Flow", content: "", enabled: true }
              ]);
              setOpenId(newId);
            }}
          >
            + Add New Flow
          </Button>
        </div>
      </SortableContext>
    </DndContext>
  );
}

function SortableItem({ item, index, openId, setOpenId, setItems }: any) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isOpen = openId === item.id;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="border rounded-xl bg-background"
    >
      {/* HEADER */}
      <div
        className="flex items-center justify-between p-3 cursor-pointer"
        onClick={() => setOpenId(isOpen ? null : item.id)}
      >
        <div className="flex items-center gap-2">
          <div {...attributes} {...listeners}>
            <GripVertical className="w-4 h-4 cursor-grab text-muted-foreground mr-1" />
          </div>

          <span className="text-sm font-semibold text-muted-foreground">{index + 1}.</span>
          
          <Input 
            value={item.title}
            onChange={(e) => {
              setItems((prev: any) =>
                prev.map((i: any) =>
                  i.id === item.id ? { ...i, title: e.target.value } : i,
                ),
              );
            }}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              // Spacebar events might conflict with DnD or triggers if bubbling
              if (e.key === " ") e.stopPropagation();
            }}
            className="h-8 border-transparent hover:border-input bg-transparent px-2 w-[250px] font-medium focus-visible:ring-1"
          />
        </div>

        <div
          className="flex items-center gap-3"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="text-xs font-semibold w-7">
            {item.enabled ? "ON" : "OFF"}
          </span>
          <Switch
            checked={item.enabled}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            onCheckedChange={(checked) => {
              setItems((prev: any) =>
                prev.map((i: any) =>
                  i.id === item.id ? { ...i, enabled: checked } : i,
                ),
              );
            }}
            className="data-[state=checked]:bg-black dark:data-[state=checked]:bg-white"
          />

          <Trash 
            className="w-4 h-4 cursor-pointer text-muted-foreground hover:text-destructive transition-colors ml-2" 
            onClick={(e) => {
              e.stopPropagation();
              setItems((prev: any) => prev.filter((i: any) => i.id !== item.id));
            }}
          />
        </div>
      </div>

      {/* CONTENT */}
      {isOpen && (
        <div className="p-4 border-t">
          <Textarea
            value={item.content}
            onChange={(e) => {
              setItems((prev: any) =>
                prev.map((i: any) =>
                  i.id === item.id ? { ...i, content: e.target.value } : i,
                ),
              );
            }}
            className="min-h-[200px]"
          />
        </div>
      )}
    </div>
  );
}
