import { WorkflowDefinition } from './types';

export const WORKFLOWS: WorkflowDefinition[] = [
  {
    workflowId: 'download_document',
    name: {
      en: 'Download a Document',
      hi: 'दस्तावेज़ डाउनलोड करें',
      mr: 'डॉक्युमेंट डाउनलोड करा',
    },
    description: {
      en: 'Learn how to safely download a certificate, bill PDF, or government document and find it on your phone.',
      hi: 'प्रमाणपत्र, बिल PDF या सरकारी दस्तावेज़ सुरक्षित रूप से डाउनलोड करना और फ़ोन में ढूँढना सीखें।',
      mr: 'प्रमाणपत्र, बिल PDF किंवा सरकारी कागदपत्र सुरक्षितपणे डाउनलोड करणे आणि फोनवर शोधणे शिका.',
    },
    category: 'documents',
    estimatedMinutes: 4,
    supportedApplications: ['Citizen Portal Demo', 'DigiLocker', 'Chrome Downloads'],
    initialState: 'PORTAL_HOME',
    safetyConstraints: [
      {
        en: 'Only download documents from official websites or trusted apps. Never install ".apk" files.',
        hi: 'केवल आधिकारिक वेबसाइट या भरोसेमंद ऐप से ही दस्तावेज़ डाउनलोड करें। कभी ".apk" फ़ाइल इंस्टॉल न करें।',
        mr: 'फक्त अधिकृत वेबसाइट किंवा विश्वासू अ‍ॅपवरूनच डॉक्युमेंट डाउनलोड करा. कधीही ".apk" फाइल इन्स्टॉल करू नका.',
      },
    ],
    completionCondition: {
      en: 'Document shows "Downloaded" and you can open it from the Downloads folder.',
      hi: 'दस्तावेज़ "डाउनलोड हो गया" दिखाता है और आप इसे डाउनलोड फ़ोल्डर से खोल सकते हैं।',
      mr: 'डॉक्युमेंट "डाउनलोड झाले" असे दिसते आणि तुम्ही ते डाउनलोड्स फोल्डरमधून उघडू शकता.',
    },
    summaryLearned: {
      en: 'You learned how to open your documents section, tap Download, and find the saved PDF in Downloads.',
      hi: 'आपने सीखा कि दस्तावेज़ अनुभाग कैसे खोलें, डाउनलोड कैसे दबाएं और सहेजी गई PDF को डाउनलोड फ़ोल्डर में कैसे ढूँढें।',
      mr: 'तुम्ही डॉक्युमेंट विभाग कसा उघडायचा, डाउनलोड कसे दाबायचे आणि जतन केलेली PDF डाउनलोड्समध्ये कशी शोधायची ते शिकलात.',
    },
    steps: [
      {
        stepId: 'doc_step_1',
        stepNumber: 1,
        expectedScreenState: 'PORTAL_HOME',
        instructionDetailed: {
          en: 'Open the Citizen Documents app or practice screen. Look for the button called "My Documents".',
          hi: 'नागरिक दस्तावेज़ ऐप या अभ्यास स्क्रीन खोलें। "मेरे दस्तावेज़ (My Documents)" बटन देखें।',
          mr: 'नागरिक दस्तऐवज अ‍ॅप किंवा सराव स्क्रीन उघडा. "माझे दस्तऐवज (My Documents)" बटण पहा.',
        },
        instructionShort: {
          en: 'Open the app and tap "My Documents".',
          hi: 'ऐप खोलें और "My Documents" दबाएं।',
          mr: 'अ‍ॅप उघडा आणि "My Documents" दाबा.',
        },
        instructionMinimal: {
          en: 'Open My Documents.',
          hi: 'My Documents खोलें।',
          mr: 'My Documents उघडा.',
        },
        whyThisMatters: {
          en: 'Official certificates and PDFs are kept inside the "My Documents" section.',
          hi: 'सभी आधिकारिक प्रमाणपत्र और PDF "मेरे दस्तावेज़" भाग में सुरक्षित रहते हैं।',
          mr: 'सर्व अधिकृत प्रमाणपत्रे आणि PDF "माझे दस्तऐवज" विभागात असतात.',
        },
        termExplanation: {
          term: { en: 'PDF Document', hi: 'PDF दस्तावेज़', mr: 'PDF दस्तऐवज' },
          meaning: {
            en: 'A digital paper file that looks the same on every phone and cannot be changed easily.',
            hi: 'एक डिजिटल कागज़ की फ़ाइल जो हर फ़ोन पर एक जैसी दिखती है।',
            mr: 'एक डिजिटल कागदाची फाइल जी प्रत्येक फोनवर सारखीच दिसते.',
          },
        },
        validationRule: {
          expectedScreenKeywords: ['documents', 'portal', 'my documents', 'home'],
          expectedButtons: ['My Documents'],
          minimumConfidence: 0.7,
        },
        recoveryPath: {
          trigger: 'wrong_screen',
          explanation: {
            en: 'You appear to be on a different screen.',
            hi: 'लगता है आप किसी दूसरी स्क्रीन पर हैं।',
            mr: 'तुम्ही कदाचित दुसऱ्या स्क्रीनवर आहात.',
          },
          actionInstruction: {
            en: 'Tap the Back arrow at the bottom or top left to return to the Home screen, then tap "My Documents".',
            hi: 'होम स्क्रीन पर वापस जाने के लिए पीछे (Back) तीर दबाएं, फिर "My Documents" दबाएं।',
            mr: 'होम स्क्रीनवर परत जाण्यासाठी मागे (Back) बाण दाबा, मग "My Documents" दाबा.',
          },
        },
      },
      {
        stepId: 'doc_step_2',
        stepNumber: 2,
        expectedScreenState: 'DOCUMENTS_LIST',
        instructionDetailed: {
          en: 'Now you see your list of documents. Tap on the document you need, such as "Pension Certificate".',
          hi: 'अब आपको दस्तावेज़ों की सूची दिख रही है। जिस दस्तावेज़ की ज़रूरत है, जैसे "Pension Certificate", उस पर दबाएं।',
          mr: 'आता तुम्हाला दस्तऐवजांची यादी दिसत आहे. तुम्हाला हव्या असलेल्या "Pension Certificate" वर दाबा.',
        },
        instructionShort: {
          en: 'Select "Pension Certificate" from the list.',
          hi: 'सूची से "Pension Certificate" चुनें।',
          mr: 'यादीतून "Pension Certificate" निवडा.',
        },
        instructionMinimal: {
          en: 'Select the document.',
          hi: 'दस्तावेज़ चुनें।',
          mr: 'दस्तऐवज निवडा.',
        },
        whyThisMatters: {
          en: 'Opening the document first lets you confirm it is the right file before saving it.',
          hi: 'पहले दस्तावेज़ खोलने से आप पक्का कर सकते हैं कि यह सही फ़ाइल है।',
          mr: 'प्रथम दस्तऐवज उघडल्यामुळे तीच योग्य फाइल आहे याची खात्री होते.',
        },
        validationRule: {
          expectedScreenKeywords: ['certificate', 'pension', 'documents list', 'select'],
          expectedButtons: ['Pension Certificate'],
          minimumConfidence: 0.7,
        },
        recoveryPath: {
          trigger: 'not_found',
          explanation: {
            en: 'If you tapped the wrong file, do not worry.',
            hi: 'अगर आपने गलत फ़ाइल दबा दी है, तो चिंता न करें।',
            mr: 'तुम्ही चुकीची फाइल दाबली असल्यास काळजी करू नका.',
          },
          actionInstruction: {
            en: 'Tap the Back button once to see the document list again.',
            hi: 'दस्तावेज़ सूची फिर से देखने के लिए एक बार Back बटन दबाएं।',
            mr: 'दस्तऐवजांची यादी पुन्हा पाहण्यासाठी एकदा Back बटण दाबा.',
          },
        },
      },
      {
        stepId: 'doc_step_3',
        stepNumber: 3,
        expectedScreenState: 'DOCUMENT_PREVIEW',
        instructionDetailed: {
          en: 'Great! You can see the document preview. Now tap the "Download PDF" button with the downward arrow.',
          hi: 'बहुत बढ़िया! अब आप दस्तावेज़ देख सकते हैं। अब नीचे की ओर तीर वाले "Download PDF" बटन को दबाएं।',
          mr: 'छान! आता तुम्हाला दस्तऐवज दिसत आहे. आता खालील बाण असलेल्या "Download PDF" बटणावर दाबा.',
        },
        instructionShort: {
          en: 'Tap "Download PDF".',
          hi: '"Download PDF" दबाएं।',
          mr: '"Download PDF" दाबा.',
        },
        instructionMinimal: {
          en: 'Tap Download PDF.',
          hi: 'Download PDF दबाएं।',
          mr: 'Download PDF दाबा.',
        },
        whyThisMatters: {
          en: 'Downloading saves a copy on your phone so you can open it even without internet.',
          hi: 'डाउनलोड करने से फ़ाइल फ़ोन में सेव हो जाती है, जिससे आप बिना इंटरनेट के भी इसे देख सकते हैं।',
          mr: 'डाउनलोड केल्याने फाइल फोनमध्ये जतन होते, त्यामुळे इंटरनेट नसतानाही ती पाहता येते.',
        },
        termExplanation: {
          term: { en: 'Download', hi: 'डाउनलोड', mr: 'डाउनलोड' },
          meaning: {
            en: 'Saving a copy of a file from the internet onto your own phone.',
            hi: 'इंटरनेट से फ़ाइल की एक कॉपी अपने फ़ोन में सेव करना।',
            mr: 'इंटरनेटवरून फाइलची प्रत स्वतःच्या फोनमध्ये जतन करणे.',
          },
        },
        validationRule: {
          expectedScreenKeywords: ['preview', 'download pdf', 'certificate'],
          expectedButtons: ['Download PDF'],
          minimumConfidence: 0.7,
        },
        recoveryPath: {
          trigger: 'permission_or_cancel',
          explanation: {
            en: 'Sometimes the phone asks permission to save files.',
            hi: 'कभी-कभी फ़ोन फ़ाइल सेव करने की अनुमति मांगता है।',
            mr: 'कधीकधी फोन फाइल जतन करण्याची परवानगी मागतो.',
          },
          actionInstruction: {
            en: 'If a pop-up asks to allow storage, tap "Allow", then tap "Download PDF" again.',
            hi: 'यदि अनुमति का बॉक्स दिखे, तो "Allow" दबाएं और फिर "Download PDF" दबाएं।',
            mr: 'जर परवानगीचा संदेश आला तर "Allow" दाबा आणि पुन्हा "Download PDF" दाबा.',
          },
        },
      },
      {
        stepId: 'doc_step_4',
        stepNumber: 4,
        expectedScreenState: 'DOWNLOAD_COMPLETE',
        instructionDetailed: {
          en: 'Your file is saved! Tap "Open Downloads" to verify you can see your saved PDF.',
          hi: 'आपकी फ़ाइल सेव हो गई है! अपनी सहेजी हुई PDF देखने के लिए "Open Downloads" दबाएं।',
          mr: 'तुमची फाइल जतन झाली आहे! जतन केलेली PDF पाहण्यासाठी "Open Downloads" दाबा.',
        },
        instructionShort: {
          en: 'Tap "Open Downloads" to confirm your file.',
          hi: 'फ़ाइल की पुष्टि के लिए "Open Downloads" दबाएं।',
          mr: 'फाइल तपासण्यासाठी "Open Downloads" दाबा.',
        },
        instructionMinimal: {
          en: 'Verify in Downloads.',
          hi: 'Downloads में जांचें।',
          mr: 'Downloads मध्ये तपासा.',
        },
        whyThisMatters: {
          en: 'Checking the Downloads folder ensures you always know where your saved documents live.',
          hi: 'डाउनलोड फ़ोल्डर देखने से आपको हमेशा पता रहता है कि आपकी फ़ाइलें कहाँ मिलती हैं।',
          mr: 'डाउनलोड्स फोल्डर तपासल्याने तुमच्या फाइल्स कुठे असतात हे नेहमी लक्षात राहते.',
        },
        validationRule: {
          expectedScreenKeywords: ['downloaded', 'downloads', 'saved', 'open downloads'],
          expectedButtons: ['Open Downloads'],
          minimumConfidence: 0.7,
        },
        recoveryPath: {
          trigger: 'cannot_find_file',
          explanation: {
            en: 'Cannot see the file right away?',
            hi: 'क्या फ़ाइल तुरंत नहीं दिख रही है?',
            mr: 'फाइल लगेच दिसत नाही का?',
          },
          actionInstruction: {
            en: 'Open the "Files" app on your phone and tap the "Downloads" folder. Your newest file is at the top.',
            hi: 'अपने फ़ोन में "Files" ऐप खोलें और "Downloads" फ़ोल्डर दबाएं। सबसे नई फ़ाइल सबसे ऊपर होगी।',
            mr: 'तुमच्या फोनमधील "Files" अ‍ॅप उघडा आणि "Downloads" फोल्डर दाबा. सर्वात नवीन फाइल वर दिसेल.',
          },
        },
      },
    ],
  },
  {
    workflowId: 'pay_electricity_bill',
    name: {
      en: 'Pay Electricity Bill',
      hi: 'बिजली का बिल भरें',
      mr: 'वीज बिल भरा',
    },
    description: {
      en: 'Learn the safe steps to check your electricity bill amount and verify details before paying.',
      hi: 'भुगतान करने से पहले बिजली बिल की राशि जांचने और विवरण पक्का करने के सुरक्षित कदम सीखें।',
      mr: 'पैसे भरण्यापूर्वी वीज बिलाची रक्कम तपासणे आणि तपशील खात्री करण्याच्या सुरक्षित पायऱ्या शिका.',
    },
    category: 'bills',
    estimatedMinutes: 5,
    supportedApplications: ['Electricity Utility Demo', 'Mahavitaran', 'BBPS'],
    initialState: 'BILL_HOME',
    safetyConstraints: [
      {
        en: 'SOPAN pauses automatically when you enter your UPI PIN or banking password. Never share your PIN with anyone.',
        hi: 'जब आप UPI पिन या बैंक पासवर्ड डालते हैं, तो सोपान अपने आप रुक जाता है। अपना पिन किसी को न बताएं।',
        mr: 'तुम्ही UPI पिन किंवा बँक पासवर्ड टाकता तेव्हा सोपान आपोआप थांबतो. तुमचा पिन कोणालाही सांगू नका.',
      },
    ],
    completionCondition: {
      en: 'Bill details verified and payment confirmation receipt is visible.',
      hi: 'बिल विवरण सत्यापित हो गया और भुगतान रसीद दिखाई दे रही है।',
      mr: 'बिलाचा तपशील तपासला आणि पेमेंट पावती दिसत आहे.',
    },
    summaryLearned: {
      en: 'You learned how to enter your Consumer Number, verify the bill name & amount, and safely reach payment.',
      hi: 'आपने सीखा कि उपभोक्ता संख्या (Consumer Number) कैसे डालें और भुगतान से पहले नाम व राशि कैसे जांचें।',
      mr: 'तुम्ही ग्राहक क्रमांक (Consumer Number) कसा टाकायचा आणि पेमेंटपूर्वी नाव व रक्कम कशी तपासायची ते शिकलात.',
    },
    steps: [
      {
        stepId: 'bill_step_1',
        stepNumber: 1,
        expectedScreenState: 'BILL_HOME',
        instructionDetailed: {
          en: 'Open your electricity app. Tap on "Pay Electricity Bill".',
          hi: 'अपना बिजली बिल ऐप खोलें। "बिजली बिल भरें (Pay Electricity Bill)" दबाएं।',
          mr: 'तुमचे वीज बिल अ‍ॅप उघडा. "वीज बिल भरा (Pay Electricity Bill)" वर दाबा.',
        },
        instructionShort: {
          en: 'Tap "Pay Electricity Bill".',
          hi: '"Pay Electricity Bill" दबाएं।',
          mr: '"Pay Electricity Bill" दाबा.',
        },
        instructionMinimal: {
          en: 'Select Pay Electricity Bill.',
          hi: 'Pay Electricity Bill चुनें।',
          mr: 'Pay Electricity Bill निवडा.',
        },
        whyThisMatters: {
          en: 'Choosing the official electricity bill section avoids wrong payments.',
          hi: 'सही बिजली बिल अनुभाग चुनने से गलत भुगतान से बचाव होता है।',
          mr: 'योग्य वीज बिल विभाग निवडल्याने चुकीचे पेमेंट टळते.',
        },
        validationRule: {
          expectedScreenKeywords: ['electricity', 'bill', 'pay'],
          expectedButtons: ['Pay Electricity Bill'],
          minimumConfidence: 0.7,
        },
        recoveryPath: {
          trigger: 'wrong_category',
          explanation: {
            en: 'Tapped mobile recharge or another bill by mistake?',
            hi: 'गलती से मोबाइल रिचार्ज या कोई और बिल दब गया?',
            mr: 'चुकीने मोबाईल रिचार्ज किंवा दुसरे बिल दाबले गेले का?',
          },
          actionInstruction: {
            en: 'Tap the Back arrow to return to the main menu and look for the bulb icon labelled "Electricity".',
            hi: 'मुख्य मेनू पर जाने के लिए Back दबाएं और बल्ब के निशान वाला "Electricity" विकल्प चुनें।',
            mr: 'मुख्य मेनूवर जाण्यासाठी Back दाबा आणि दिव्याचे चिन्ह असलेला "Electricity" पर्याय निवडा.',
          },
        },
      },
      {
        stepId: 'bill_step_2',
        stepNumber: 2,
        expectedScreenState: 'BILL_DETAILS',
        instructionDetailed: {
          en: 'Check your Consumer Number and verify that YOUR name and the correct bill amount appear on the screen.',
          hi: 'अपना उपभोक्ता नंबर (Consumer Number) जांचें और पक्का करें कि स्क्रीन पर आपका नाम और सही राशि दिख रही है।',
          mr: 'तुमचा ग्राहक क्रमांक (Consumer Number) तपासा आणि स्क्रीनवर तुमचे नाव व योग्य रक्कम दिसत असल्याची खात्री करा.',
        },
        instructionShort: {
          en: 'Verify your name and bill amount, then tap "Proceed to Pay".',
          hi: 'नाम और राशि जांचें, फिर "Proceed to Pay" दबाएं।',
          mr: 'नाव आणि रक्कम तपासा, मग "Proceed to Pay" दाबा.',
        },
        instructionMinimal: {
          en: 'Verify bill details & proceed.',
          hi: 'विवरण जांचें और आगे बढ़ें।',
          mr: 'तपशील तपासा आणि पुढे जा.',
        },
        whyThisMatters: {
          en: 'Checking your name prevents paying someone else’s electricity bill by mistake.',
          hi: 'अपना नाम जांचने से गलती से किसी और का बिल भरने से बचाव होता है।',
          mr: 'नाव तपासल्यामुळे चुकीने दुसऱ्याचे बिल भरले जाणे टळते.',
        },
        termExplanation: {
          term: { en: 'Consumer Number', hi: 'उपभोक्ता संख्या', mr: 'ग्राहक क्रमांक' },
          meaning: {
            en: 'A unique 10-12 digit number printed at the top of your paper electricity bill.',
            hi: 'आपके कागज़ के बिजली बिल के ऊपर छपा 10-12 अंकों का विशेष नंबर।',
            mr: 'तुमच्या कागदी वीज बिलाच्या वर छापलेला १०-१२ अंकी विशिष्ट क्रमांक.',
          },
        },
        validationRule: {
          expectedScreenKeywords: ['bill details', 'amount', 'consumer', 'proceed to pay'],
          expectedButtons: ['Proceed to Pay'],
          minimumConfidence: 0.7,
        },
        recoveryPath: {
          trigger: 'wrong_name',
          explanation: {
            en: 'If the name on the bill is not yours, stop immediately.',
            hi: 'यदि बिल पर आपका नाम नहीं है, तो तुरंत रुक जाएं।',
            mr: 'बिलावर तुमचे नाव नसेल तर लगेच थांबा.',
          },
          actionInstruction: {
            en: 'Tap Back and carefully re-enter the Consumer Number from your paper bill.',
            hi: 'Back दबाएं और कागज़ के बिल से देखकर उपभोक्ता नंबर फिर से ध्यान से लिखें।',
            mr: 'Back दाबा आणि कागदी बिलावरून पाहून ग्राहक क्रमांक पुन्हा काळजीपूर्वक टाका.',
          },
        },
      },
      {
        stepId: 'bill_step_3',
        stepNumber: 3,
        expectedScreenState: 'PAYMENT_RECEIPT',
        instructionDetailed: {
          en: 'After you complete payment safely in your UPI app, check that the screen says "Payment Successful" and tap "Save Receipt".',
          hi: 'UPI ऐप में सुरक्षित भुगतान करने के बाद जांचें कि स्क्रीन पर "Payment Successful" लिखा है और "Save Receipt" दबाएं।',
          mr: 'UPI अ‍ॅपमध्ये सुरक्षित पेमेंट केल्यानंतर स्क्रीनवर "Payment Successful" दिसत आहे का ते तपासा आणि "Save Receipt" दाबा.',
        },
        instructionShort: {
          en: 'Confirm "Payment Successful" and tap "Save Receipt".',
          hi: '"Payment Successful" देखकर "Save Receipt" दबाएं।',
          mr: '"Payment Successful" पाहून "Save Receipt" दाबा.',
        },
        instructionMinimal: {
          en: 'Save the receipt.',
          hi: 'रसीद सहेजें।',
          mr: 'पावती जतन करा.',
        },
        whyThisMatters: {
          en: 'A saved receipt is your proof of payment if the electricity office ever asks.',
          hi: 'सहेजी गई रसीद आपके भुगतान का पक्का सबूत है।',
          mr: 'जतन केलेली पावती ही तुमच्या पेमेंटचा पक्का पुरावा असते.',
        },
        validationRule: {
          expectedScreenKeywords: ['payment successful', 'receipt', 'paid'],
          expectedButtons: ['Save Receipt'],
          minimumConfidence: 0.7,
        },
        recoveryPath: {
          trigger: 'payment_pending',
          explanation: {
            en: 'If it says "Pending", do not pay a second time right away.',
            hi: 'यदि "Pending" दिख रहा है, तो तुरंत दोबारा भुगतान न करें।',
            mr: 'जर "Pending" दिसत असेल तर लगेच दुसऱ्यांदा पेमेंट करू नका.',
          },
          actionInstruction: {
            en: 'Wait 15 minutes and check your Payment History before trying again.',
            hi: '15 मिनट प्रतीक्षा करें और दोबारा प्रयास करने से पहले Payment History जांचें।',
            mr: '१५ मिनिटे थांबा आणि पुन्हा प्रयत्न करण्यापूर्वी Payment History तपासा.',
          },
        },
      },
    ],
  },
  {
    workflowId: 'find_payment_receipt',
    name: {
      en: 'Find a Payment Receipt',
      hi: 'भुगतान की रसीद ढूँढें',
      mr: 'पेमेंट पावती शोधा',
    },
    description: {
      en: 'Locate an older payment receipt in your payment history to check or share proof.',
      hi: 'पुरानी भुगतान रसीद को इतिहास में ढूँढना और जांचना सीखें।',
      mr: 'जुनी पेमेंट पावती हिस्टरीमध्ये शोधणे आणि तपासणे शिका.',
    },
    category: 'bills',
    estimatedMinutes: 3,
    supportedApplications: ['Payment App', 'Electricity Utility Demo'],
    initialState: 'PAYMENT_HOME',
    safetyConstraints: [
      {
        en: 'Never share your UPI PIN when checking past receipts. Viewing receipts never requires a PIN.',
        hi: 'पुरानी रसीद देखने के लिए कभी भी UPI पिन की आवश्यकता नहीं होती।',
        mr: 'जुनी पावती पाहण्यासाठी कधीही UPI पिनची गरज नसते.',
      },
    ],
    completionCondition: {
      en: 'The payment receipt with Transaction ID and Date is visible.',
      hi: 'ट्रांज़ैक्शन आईडी और तारीख के साथ रसीद दिखाई दे रही है।',
      mr: 'ट्रान्झॅक्शन आयडी आणि तारखेसह पावती दिसत आहे.',
    },
    summaryLearned: {
      en: 'You learned how to open Payment History and view any past receipt.',
      hi: 'आपने सीखा कि Payment History कैसे खोलें और कोई भी पुरानी रसीद कैसे देखें।',
      mr: 'तुम्ही Payment History कशी उघडायची आणि जुनी पावती कशी पाहायची ते शिकलात.',
    },
    steps: [
      {
        stepId: 'rec_step_1',
        stepNumber: 1,
        expectedScreenState: 'PAYMENT_HOME',
        instructionDetailed: {
          en: 'Open your payment app and look for "Transaction History" or "Payment History". Tap it.',
          hi: 'अपना पेमेंट ऐप खोलें और "Transaction History" या "Payment History" विकल्प दबाएं।',
          mr: 'तुमचे पेमेंट अ‍ॅप उघडा आणि "Transaction History" किंवा "Payment History" पर्यायावर दाबा.',
        },
        instructionShort: {
          en: 'Tap "Transaction History".',
          hi: '"Transaction History" दबाएं।',
          mr: '"Transaction History" दाबा.',
        },
        instructionMinimal: {
          en: 'Open History.',
          hi: 'History खोलें।',
          mr: 'History उघडा.',
        },
        whyThisMatters: {
          en: 'Every payment you make is automatically listed in History with its date and amount.',
          hi: 'आपके द्वारा किया गया हर भुगतान तारीख और राशि के साथ History में दर्ज रहता है।',
          mr: 'तुम्ही केलेले प्रत्येक पेमेंट तारीख आणि रकमेसह History मध्ये नोंदवलेले असते.',
        },
        validationRule: {
          expectedScreenKeywords: ['history', 'transactions', 'payments'],
          expectedButtons: ['Transaction History'],
          minimumConfidence: 0.7,
        },
        recoveryPath: {
          trigger: 'menu_hidden',
          explanation: {
            en: 'Cannot see History on the first screen?',
            hi: 'क्या पहली स्क्रीन पर History नहीं दिख रहा?',
            mr: 'पहिल्या स्क्रीनवर History दिसत नाहीये का?',
          },
          actionInstruction: {
            en: 'Scroll down gently using one finger. History is usually near the bottom.',
            hi: 'एक उंगली से धीरे से नीचे स्क्रॉल करें। History आमतौर पर नीचे होती है।',
            mr: 'एका बोटाने हळूच खाली स्क्रोल करा. History सहसा खालच्या बाजूला असते.',
          },
        },
      },
      {
        stepId: 'rec_step_2',
        stepNumber: 2,
        expectedScreenState: 'RECEIPT_VIEW',
        instructionDetailed: {
          en: 'Tap on the payment row with the date and amount you want. You will see the full receipt with Transaction ID.',
          hi: 'जिस तारीख और राशि की रसीद चाहिए, उस पर दबाएं। आपको Transaction ID के साथ पूरी रसीद दिखेगी।',
          mr: 'ज्या तारखेची आणि रकमेची पावती हवी आहे त्यावर दाबा. तुम्हाला Transaction ID सह पूर्ण पावती दिसेल.',
        },
        instructionShort: {
          en: 'Tap the payment row to view its receipt.',
          hi: 'रसीद देखने के लिए उस भुगतान पर दबाएं।',
          mr: 'पावती पाहण्यासाठी त्या पेमेंटवर दाबा.',
        },
        instructionMinimal: {
          en: 'Open the receipt.',
          hi: 'रसीद खोलें।',
          mr: 'पावती उघडा.',
        },
        whyThisMatters: {
          en: 'The Transaction ID proves your payment was completed.',
          hi: 'Transaction ID आपके भुगतान के पूरा होने का प्रमाण है।',
          mr: 'Transaction ID तुमचे पेमेंट पूर्ण झाल्याचा पुरावा असतो.',
        },
        validationRule: {
          expectedScreenKeywords: ['receipt', 'transaction id', 'paid', 'date'],
          expectedButtons: ['Share Receipt'],
          minimumConfidence: 0.7,
        },
        recoveryPath: {
          trigger: 'wrong_entry',
          explanation: {
            en: 'Opened a different date by mistake?',
            hi: 'गलती से किसी दूसरी तारीख का भुगतान खुल गया?',
            mr: 'चुकीने दुसऱ्या तारखेचे पेमेंट उघडले का?',
          },
          actionInstruction: {
            en: 'Tap Back once and select the payment with the matching date.',
            hi: 'एक बार Back दबाएं और सही तारीख वाला भुगतान चुनें।',
            mr: 'एकदा Back दाबा आणि योग्य तारखेचे पेमेंट निवडा.',
          },
        },
      },
    ],
  },
  {
    workflowId: 'book_appointment',
    name: {
      en: 'Book a Doctor Appointment',
      hi: 'डॉक्टर की अपॉइंटमेंट बुक करें',
      mr: 'डॉक्टरांची अपॉइंटमेंट बुक करा',
    },
    description: {
      en: 'Choose a clinic date and time slot calmly without double-booking.',
      hi: 'बिना किसी गलती के क्लिनिक की तारीख और समय चुनना सीखें।',
      mr: 'कोणत्याही गोंधळाशिवाय क्लिनिकची तारीख आणि वेळ निवडणे शिका.',
    },
    category: 'appointments',
    estimatedMinutes: 4,
    supportedApplications: ['Health Clinic Demo', 'eSanjeevani'],
    initialState: 'CLINIC_HOME',
    safetyConstraints: [
      {
        en: 'Verify the clinic name and date before tapping Confirm.',
        hi: 'Confirm दबाने से पहले क्लिनिक का नाम और तारीख ज़रूर जांचें।',
        mr: 'Confirm दाबण्यापूर्वी क्लिनिकचे नाव आणि तारीख नक्की तपासा.',
      },
    ],
    completionCondition: {
      en: 'Appointment confirmation number is displayed.',
      hi: 'अपॉइंटमेंट कन्फर्मेशन नंबर स्क्रीन पर दिख रहा है।',
      mr: 'अपॉइंटमेंट कन्फर्मेशन नंबर स्क्रीनवर दिसत आहे.',
    },
    summaryLearned: {
      en: 'You learned how to pick a date, select a time slot, and confirm an appointment.',
      hi: 'आपने तारीख चुनना, समय चुनना और अपॉइंटमेंट पक्का करना सीखा।',
      mr: 'तुम्ही तारीख निवडणे, वेळ निवडणे आणि अपॉइंटमेंट पक्की करणे शिकलात.',
    },
    steps: [
      {
        stepId: 'apt_step_1',
        stepNumber: 1,
        expectedScreenState: 'CLINIC_HOME',
        instructionDetailed: {
          en: 'Open the clinic app and tap "Book Appointment".',
          hi: 'क्लिनिक ऐप खोलें और "Book Appointment" दबाएं।',
          mr: 'क्लिनिक अ‍ॅप उघडा आणि "Book Appointment" वर दाबा.',
        },
        instructionShort: {
          en: 'Tap "Book Appointment".',
          hi: '"Book Appointment" दबाएं।',
          mr: '"Book Appointment" दाबा.',
        },
        instructionMinimal: {
          en: 'Open Book Appointment.',
          hi: 'Book Appointment खोलें।',
          mr: 'Book Appointment उघडा.',
        },
        whyThisMatters: {
          en: 'Booking online saves waiting time at the clinic.',
          hi: 'ऑनलाइन बुकिंग से क्लिनिक में इंतजार का समय बचता है।',
          mr: 'ऑनलाइन बुकिंगमुळे क्लिनिकमध्ये वाट पाहण्याचा वेळ वाचतो.',
        },
        validationRule: {
          expectedScreenKeywords: ['clinic', 'doctor', 'book appointment'],
          expectedButtons: ['Book Appointment'],
          minimumConfidence: 0.7,
        },
        recoveryPath: {
          trigger: 'wrong_tab',
          explanation: {
            en: 'Not on the booking page?',
            hi: 'क्या आप बुकिंग पेज पर नहीं हैं?',
            mr: 'तुम्ही बुकिंग पेजवर नाही आहात का?',
          },
          actionInstruction: {
            en: 'Tap the Home icon at the bottom left and select "Book Appointment".',
            hi: 'नीचे बाईं ओर Home आइकन दबाएं और "Book Appointment" चुनें।',
            mr: 'खाली डावीकडे Home चिन्ह दाबा आणि "Book Appointment" निवडा.',
          },
        },
      },
      {
        stepId: 'apt_step_2',
        stepNumber: 2,
        expectedScreenState: 'SLOT_SELECTION',
        instructionDetailed: {
          en: 'Choose a comfortable morning or evening time slot, then tap "Confirm Booking".',
          hi: 'अपनी सुविधा के अनुसार सुबह या शाम का समय चुनें, फिर "Confirm Booking" दबाएं।',
          mr: 'तुमच्या सोयीनुसार सकाळची किंवा संध्याकाळची वेळ निवडा, मग "Confirm Booking" दाबा.',
        },
        instructionShort: {
          en: 'Pick a time slot and tap "Confirm Booking".',
          hi: 'समय चुनें और "Confirm Booking" दबाएं।',
          mr: 'वेळ निवडा आणि "Confirm Booking" दाबा.',
        },
        instructionMinimal: {
          en: 'Select slot & confirm.',
          hi: 'समय चुनें और पक्का करें।',
          mr: 'वेळ निवडा आणि निश्चित करा.',
        },
        whyThisMatters: {
          en: 'Confirming reserves your slot so the doctor’s desk expects you.',
          hi: 'कन्फर्म करने से आपका समय आरक्षित हो जाता है।',
          mr: 'निश्चित केल्यामुळे तुमची वेळ राखून ठेवली जाते.',
        },
        validationRule: {
          expectedScreenKeywords: ['slot', 'morning', 'confirm booking'],
          expectedButtons: ['Confirm Booking'],
          minimumConfidence: 0.7,
        },
        recoveryPath: {
          trigger: 'slot_full',
          explanation: {
            en: 'If a time slot is greyed out, it is already full.',
            hi: 'यदि कोई समय हल्का (ग्रे) दिख रहा है, तो वह पहले से भरा है।',
            mr: 'जर एखादी वेळ फिकट (ग्रे) दिसत असेल, तर ती आधीच भरलेली आहे.',
          },
          actionInstruction: {
            en: 'Tap any dark/clear time slot instead.',
            hi: 'उसके बजाय कोई गहरा/स्पष्ट दिखने वाला समय चुनें।',
            mr: 'त्याऐवजी कोणतीही स्पष्ट दिसणारी वेळ निवडा.',
          },
        },
      },
    ],
  },
  {
    workflowId: 'share_photo_safely',
    name: {
      en: 'Share a Photo or Document Safely',
      hi: 'फ़ोटो या दस्तावेज़ सुरक्षित साझा करें',
      mr: 'फोटो किंवा डॉक्युमेंट सुरक्षितपणे शेअर करा',
    },
    description: {
      en: 'Send a photo or PDF to a family member without accidentally sending it to a large group.',
      hi: 'गलती से किसी बड़े ग्रुप में भेजे बिना परिवार के सदस्य को फ़ोटो या PDF भेजना सीखें।',
      mr: 'चुकीने मोठ्या ग्रुपवर न पाठवता कुटुंबातील व्यक्तीला फोटो किंवा PDF पाठवायला शिका.',
    },
    category: 'communication',
    estimatedMinutes: 3,
    supportedApplications: ['WhatsApp', 'Gallery'],
    initialState: 'CHAT_LIST',
    safetyConstraints: [
      {
        en: 'Always double-check the person’s name at the top before pressing Send.',
        hi: 'भेजने (Send) से पहले ऊपर व्यक्ति का नाम ज़रूर जांच लें।',
        mr: 'पाठवण्यापूर्वी (Send) वरती व्यक्तीचे नाव नक्की तपासा.',
      },
    ],
    completionCondition: {
      en: 'Photo appears in the correct person’s chat.',
      hi: 'फ़ोटो सही व्यक्ति की चैट में दिखाई दे रही है।',
      mr: 'फोटो योग्य व्यक्तीच्या चॅटमध्ये दिसत आहे.',
    },
    summaryLearned: {
      en: 'You learned how to pick the exact recipient, attach a file, and verify before sending.',
      hi: 'आपने सही व्यक्ति चुनना, फ़ाइल जोड़ना और भेजने से पहले जांचना सीखा।',
      mr: 'तुम्ही योग्य व्यक्ती निवडणे, फाइल जोडणे आणि पाठवण्यापूर्वी तपासणे शिकलात.',
    },
    steps: [
      {
        stepId: 'share_step_1',
        stepNumber: 1,
        expectedScreenState: 'CHAT_LIST',
        instructionDetailed: {
          en: 'Open your messaging app and tap the name of the family member you want to send the photo to.',
          hi: 'अपना मैसेजिंग ऐप खोलें और परिवार के उस सदस्य का नाम दबाएं जिसे आप फ़ोटो भेजना चाहते हैं।',
          mr: 'तुमचे मेसेजिंग अ‍ॅप उघडा आणि ज्या कुटुंबियाला फोटो पाठवायचा आहे त्यांच्या नावावर दाबा.',
        },
        instructionShort: {
          en: 'Open the chat of the person you want to send to.',
          hi: 'जिस व्यक्ति को भेजना है उसकी चैट खोलें।',
          mr: 'ज्या व्यक्तीला पाठवायचे आहे तिची चॅट उघडा.',
        },
        instructionMinimal: {
          en: 'Open recipient chat.',
          hi: 'प्राप्तकर्ता की चैट खोलें।',
          mr: 'व्यक्तीची चॅट उघडा.',
        },
        whyThisMatters: {
          en: 'Opening the person’s chat first ensures your photo goes only to them.',
          hi: 'पहले सही व्यक्ति की चैट खोलने से फ़ोटो केवल उन्हीं को जाती है।',
          mr: 'प्रथम योग्य व्यक्तीची चॅट उघडल्यास फोटो फक्त त्यांनाच जातो.',
        },
        validationRule: {
          expectedScreenKeywords: ['chat', 'message', 'attach'],
          expectedButtons: ['Attach'],
          minimumConfidence: 0.7,
        },
        recoveryPath: {
          trigger: 'wrong_person',
          explanation: {
            en: 'Opened a group or wrong person?',
            hi: 'क्या कोई ग्रुप या गलत व्यक्ति खुल गया?',
            mr: 'चुकीची व्यक्ती किंवा ग्रुप उघडला गेला का?',
          },
          actionInstruction: {
            en: 'Tap Back at the top left and choose the correct person’s name.',
            hi: 'ऊपर बाईं ओर Back दबाएं और सही व्यक्ति का नाम चुनें।',
            mr: 'वर डावीकडे Back दाबा आणि योग्य व्यक्तीचे नाव निवडा.',
          },
        },
      },
      {
        stepId: 'share_step_2',
        stepNumber: 2,
        expectedScreenState: 'SEND_PREVIEW',
        instructionDetailed: {
          en: 'Tap the paperclip (Attach) icon, choose your photo, check the name at the top, and tap the green Send button.',
          hi: 'पिन (Attach) आइकन दबाएं, अपनी फ़ोटो चुनें, ऊपर नाम जांचें और हरा Send बटन दबाएं।',
          mr: 'पिन (Attach) चिन्ह दाबा, तुमचा फोटो निवडा, वर नाव तपासा आणि हिरवे Send बटण दाबा.',
        },
        instructionShort: {
          en: 'Tap Attach, pick the photo, and tap Send.',
          hi: 'Attach दबाएं, फ़ोटो चुनें और Send दबाएं।',
          mr: 'Attach दाबा, फोटो निवडा आणि Send दाबा.',
        },
        instructionMinimal: {
          en: 'Attach & Send.',
          hi: 'जोड़ें और भेजें।',
          mr: 'जोडा आणि पाठवा.',
        },
        whyThisMatters: {
          en: 'Checking the preview prevents sending blurry or private photos by mistake.',
          hi: 'प्रीव्यू देखने से गलती से धुंधली या निजी फ़ोटो भेजने से बचाव होता है।',
          mr: 'प्रीव्ह्यू तपासल्याने चुकीचा किंवा खाजगी फोटो पाठवला जात नाही.',
        },
        validationRule: {
          expectedScreenKeywords: ['send', 'preview', 'photo'],
          expectedButtons: ['Send'],
          minimumConfidence: 0.7,
        },
        recoveryPath: {
          trigger: 'wrong_photo',
          explanation: {
            en: 'Picked the wrong photo before pressing Send?',
            hi: 'Send दबाने से पहले गलत फ़ोटो चुन ली?',
            mr: 'Send दाबण्यापूर्वी चुकीचा फोटो निवडला गेला का?',
          },
          actionInstruction: {
            en: 'Tap the "X" or Back arrow before pressing Send to choose a different photo.',
            hi: 'दूसरी फ़ोटो चुनने के लिए Send दबाने से पहले "X" या Back तीर दबाएं।',
            mr: 'दुसरा फोटो निवडण्यासाठी Send दाबण्यापूर्वी "X" किंवा Back बाण दाबा.',
          },
        },
      },
    ],
  },
  {
    workflowId: 'understand_notification',
    name: {
      en: 'Understand a Phone Notification',
      hi: 'फ़ोन के नोटिफ़िकेशन समझें',
      mr: 'फोनवरील नोटिफिकेशन समजून घ्या',
    },
    description: {
      en: 'Learn how to read top-bar alerts calmly and tell real updates apart from spam.',
      hi: 'ऊपर आने वाली सूचनाओं को शांति से पढ़ना और असली व नकली अलर्ट पहचानना सीखें।',
      mr: 'वर येणाऱ्या सूचना शांतपणे वाचणे आणि खऱ्या व बनावट सूचना ओळखणे शिका.',
    },
    category: 'basics',
    estimatedMinutes: 3,
    supportedApplications: ['Android System'],
    initialState: 'NOTIFICATION_SHADE',
    safetyConstraints: [
      {
        en: 'Never tap notifications promising "You won a lottery" or "Your bank will be blocked today".',
        hi: '"आपने लॉटरी जीती" या "बैंक आज बंद होगा" वाले नोटिफ़िकेशन पर कभी न दबाएं।',
        mr: '"तुम्हाला लॉटरी लागली" किंवा "बँक आज बंद होईल" अशा नोटिफिकेशनवर कधीही दाबू नका.',
      },
    ],
    completionCondition: {
      en: 'You identified which app sent the alert and swiped away unwanted ads safely.',
      hi: 'आपने पहचान लिया कि अलर्ट किस ऐप से आया है और अनावश्यक विज्ञापन सुरक्षित रूप से हटा दिया।',
      mr: 'अ‍ॅलर्ट कोणत्या अ‍ॅपवरून आला आहे हे तुम्ही ओळखले आणि नको असलेली जाहिरात सुरक्षितपणे बाजूला केली.',
    },
    summaryLearned: {
      en: 'You learned how to check the app name on a notification and dismiss spam safely.',
      hi: 'आपने नोटिफ़िकेशन पर ऐप का नाम देखना और स्पैम को सुरक्षित रूप से हटाना सीखा।',
      mr: 'तुम्ही नोटिफिकेशनवर अ‍ॅपचे नाव तपासणे आणि स्पॅम सुरक्षितपणे काढणे शिकलात.',
    },
    steps: [
      {
        stepId: 'notif_step_1',
        stepNumber: 1,
        expectedScreenState: 'NOTIFICATION_SHADE',
        instructionDetailed: {
          en: 'Look at the small app name at the top-left of the alert box. Genuine alerts come from apps you know, like Messages or your Bank.',
          hi: 'सूचना बॉक्स के ऊपर बाईं ओर छोटे अक्षरों में ऐप का नाम देखें। असली सूचनाएं आपके जाने-पहचाने ऐप से आती हैं।',
          mr: 'सूचना बॉक्सच्या वर डावीकडे लहान अक्षरांत अ‍ॅपचे नाव पहा. खऱ्या सूचना तुमच्या ओळखीच्या अ‍ॅपवरून येतात.',
        },
        instructionShort: {
          en: 'Check the small app name at the top-left of the alert.',
          hi: 'अलर्ट के ऊपर बाईं ओर ऐप का नाम जांचें।',
          mr: 'अ‍ॅलर्टच्या वर डावीकडे अ‍ॅपचे नाव तपासा.',
        },
        instructionMinimal: {
          en: 'Check sender app name.',
          hi: 'ऐप का नाम जांचें।',
          mr: 'अ‍ॅपचे नाव तपासा.',
        },
        whyThisMatters: {
          en: 'Scam ads often hide inside browser notifications pretending to be system warnings.',
          hi: 'नकली विज्ञापन अक्सर ब्राउज़र नोटिफ़िकेशन के ज़रिए सिस्टम चेतावनी बनकर आते हैं।',
          mr: 'बनावट जाहिराती अनेकदा ब्राउझर नोटिफिकेशनद्वारे सिस्टम चेतावणीसारख्या दिसतात.',
        },
        validationRule: {
          expectedScreenKeywords: ['notification', 'alert', 'dismiss'],
          expectedButtons: ['Dismiss'],
          minimumConfidence: 0.7,
        },
        recoveryPath: {
          trigger: 'tapped_unknown',
          explanation: {
            en: 'Tapped an unknown notification by accident?',
            hi: 'गलती से किसी अनजान नोटिफ़िकेशन पर दब गया?',
            mr: 'चुकीने अनोळखी नोटिफिकेशनवर दाबले गेले का?',
          },
          actionInstruction: {
            en: 'Do not enter any details. Simply tap the Home button or Back arrow twice to close it.',
            hi: 'कोई भी जानकारी न डालें। इसे बंद करने के लिए बस दो बार Back या Home बटन दबाएं।',
            mr: 'कोणतीही माहिती टाकू नका. ते बंद करण्यासाठी फक्त दोनदा Back किंवा Home बटण दाबा.',
          },
        },
      },
    ],
  },
];

export function getWorkflowById(workflowId: string): WorkflowDefinition | undefined {
  return WORKFLOWS.find((w) => w.workflowId === workflowId);
}
