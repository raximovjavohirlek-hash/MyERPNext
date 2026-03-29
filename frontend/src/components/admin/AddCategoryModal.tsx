import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/lib/i18n/store";
import { useCategoriesStore } from "@/lib/store/categoriesStore";
import { Plus } from "lucide-react";

export function AddCategoryModal() {
    const { t } = useTranslation();
    const { addCategory } = useCategoriesStore();
    const [open, setOpen] = useState(false);

    const [formData, setFormData] = useState({
        name: "",
        description: "",
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.name || !formData.description) return;

        addCategory({
            name: formData.name,
            description: formData.description,
            status: "Active",
            productsCount: 0
        });

        setOpen(false);
        setFormData({ name: "", description: "" });
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button className="h-11 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold text-white px-6 shadow-md shadow-blue-200 dark:shadow-blue-900/20">
                    <Plus className="w-5 h-5 mr-2" />
                    {t("addCategoryText") || "Add Category"}
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 rounded-2xl">
                <DialogHeader>
                    <DialogTitle className="text-xl font-black text-gray-900 dark:text-gray-100">{t("addCategoryText") || "Add Category"}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 pt-4">
                    <div className="space-y-2">
                        <Label htmlFor="name" className="text-gray-700 dark:text-gray-300 font-bold">{t("categoryName") || "Category Name"}</Label>
                        <Input
                            id="name"
                            required
                            className="rounded-xl border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50"
                            value={formData.name}
                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="description" className="text-gray-700 dark:text-gray-300 font-bold">{t("description") || "Description"}</Label>
                        <Input
                            id="description"
                            required
                            className="rounded-xl border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50"
                            value={formData.description}
                            onChange={e => setFormData({ ...formData, description: e.target.value })}
                        />
                    </div>

                    <Button type="submit" className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold text-white mt-4">
                        {t("addCategoryText") || "Add Category"}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    );
}
