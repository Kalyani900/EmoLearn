// Mock data for EmoLearn Dashboard

const MOCK_DATA = {
    STUDENTS: [
        {
            id: "s1",
            name: "Aarav Sharma",
            emotions: { happy: 60, sad: 10, confused: 20, neutral: 10 },
            engagement: 85,
            status: "focused",
            connectionStatus: "connected"
        },
        {
            id: "s2",
            name: "Ishita Patel",
            emotions: { happy: 30, sad: 20, confused: 40, neutral: 10 },
            engagement: 55,
            status: "confused",
            connectionStatus: "connected"
        },
        {
            id: "s3",
            name: "Rohan Verma",
            emotions: { happy: 20, sad: 15, confused: 10, neutral: 55 },
            engagement: 40,
            status: "distracted",
            connectionStatus: "connected"
        },
        {
            id: "s4",
            name: "Meera Iyer",
            emotions: { happy: 75, sad: 5, confused: 10, neutral: 10 },
            engagement: 90,
            status: "focused",
            connectionStatus: "connected"
        },
        {
            id: "s5",
            name: "Kabir Khan",
            emotions: { happy: 40, sad: 15, confused: 30, neutral: 15 },
            engagement: 65,
            status: "confused",
            connectionStatus: "connected"
        }
    ],

    SAMPLE_EMOTIONS: {
        happy: { min: 20, max: 70 },
        sad: { min: 5, max: 25 },
        confused: { min: 10, max: 40 },
        neutral: { min: 10, max: 50 }
    }
};
