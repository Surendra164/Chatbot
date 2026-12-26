import Chat from "../model/chatSchema.js"
import Message from "../model/messageSchema.js";
import { getAvailableModels as getModelCatalogue, isModelInCatalogue } from "../service/modelCatalogService.js";

// getRecentChat: , getSingleChat , createChat, deleteChat
//

// req.user = user ki information hogi// last 20 chats muje fetch karni hai

export const getRecentChat = async(req,res)=>{
    
    try{
        
       const chats =  await Chat.find({userId:req.user._id}).select("topic updatedAt").sort({ updatedAt: -1 })
      .limit(20);

      res.status(200).json({
        message: "Your all recent chats",
        chats
      })

    }
    catch(err){
        console.log(err);
        res.status(500).json({
            message: "Interna server error"
        })
    }
}

export const getSingleChat = async(req,res)=>{
    try{
        const {chatId} = req.params;

        const chat = await Chat.findOne({_id:chatId, userId: req.user._id});

        if(!chat){
            return res.status(404).json({
                messages: "Sorry not data found"
            })
        }

        res.status(200).json({
            chatId: chat._id,
            userId: chat.userId,
            topic: chat.topic,
            model: chat.model,
            usage: chat.usage
        }) 
    }
    catch(err){
        console.log(err);
        res.status(500).json({
            message: "Interna server error"
        })
    }
}

export const getAvailableModels = async(req,res)=>{
    try {
        const models = await getModelCatalogue();
        return res.status(200).json({ models });
    } catch {
        return res.status(502).json({
            message: "Could not load the model catalogue. Please try again.",
        });
    }
}


export const createChat = async(req,res)=>{
    try{
         
        const {model} = req.body;
        if (typeof model !== "string" || model.trim() === "" || model.length > 200) {
            return res.status(400).json({
                message: "A valid model ID is required."
            })
        }

        let availableModels;
        try {
            availableModels = await getModelCatalogue();
        } catch {
            return res.status(503).json({
                message: "Available models could not be verified right now. Please try again.",
            });
        }
        if (!isModelInCatalogue(model, availableModels)) {
            return res.status(400).json({
                message: "That model is unavailable for this account. Choose an available model and try again.",
            });
        }

        // model name bheja hai ye valid hai ya nahi
        
        const chats = await Chat.create({
            userId: req.user._id,
            model,
        })


        res.status(201).json({
            chatId: chats._id,
            userId: req.user._id,
            model,
            topic: chats.topic,
            createdAt: chats.createdAt
        })


    }
    catch(err){
        console.log(err);
        res.status(500).json({
            message: "Interna server error"
        })
    }
}

export const deleteChat = async(req,res)=>{
    try{
       
        const {chatId} = req.params;

       const chat = await Chat.findOne({_id:chatId, userId: req.user._id});

       if(!chat){
            return res.status(403).json({
                message: "You are not allowed to do this"
            })
       };

        await Message.deleteMany({
            chatId: chat._id
        })

        await Chat.deleteOne({
            _id: chatId
        });

       

        res.status(200).json({
            message: "Your chat deleted successfully"
        })
    }
    catch(err){
        console.log(err);
        res.status(500).json({
            message: "Interna server error"
        })
    }
}
