import express from 'express';
const router = express.Router();

// MOCK DATA: In a real app, this would come from a database
const GLOBAL_MENU = [
    { name: "Butter Chicken", category: "Main Course", image: "https://b.zmtcdn.com/data/dish_photos/32e/50937397223b28c460a9277c6463232e.jpg" },
    { name: "Paneer Tikka", category: "Starter", image: "https://t4.ftcdn.net/jpg/02/02/76/88/360_F_202768822_M9baaQe8e9e9e9e9.jpg" },
    { name: "Dal Makhani", category: "Main Course", image: "https://www.vegrecipesofindia.com/wp-content/uploads/2015/01/dal-makhani-recipe-1.jpg" },
    { name: "Garlic Naan", category: "Bread", image: "https://www.cookwithmanali.com/wp-content/uploads/2014/11/Garlic-Naan.jpg" },
    { name: "Chicken Biryani", category: "Rice", image: "https://www.licious.in/blog/wp-content/uploads/2020/12/Hyderabadi-Chicken-Biryani.jpg" },
    { name: "Masala Dosa", category: "South Indian", image: "https://vismaifood.com/new_thumb_img/masala-dosa-recipe-how-to-make-masala-dosa-at-home-vismai-food.jpg" },
    { name: "Gulab Jamun", category: "Dessert", image: "https://aartimadan.com/wp-content/uploads/2020/11/gulab-jamun-recipe-images-12.jpg" },
    { name: "Coca Cola", category: "Drinks", image: "https://5.imimg.com/data5/SELLER/Default/2021/6/MQ/UB/IG/2996203/coca-cola-cold-drink-500x500.jpg" }
];

router.get('/menu', (req, res) => {
    // You can add search logic here: req.query.search
    const { search } = req.query;
    if(search) {
        const query = (search as string).toLowerCase();
        const filtered = GLOBAL_MENU.filter(i => i.name.toLowerCase().includes(query));
        return res.json(filtered);
    }
    res.json(GLOBAL_MENU);
});

export default router;