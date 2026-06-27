import express from 'express'
import fs from 'fs/promises'

const app = express()
app.use(express.json())

const port = 3000
const DATA_FILE = './users.json'

const readUsers = async () => {
    try {
        const data = await fs.readFile(DATA_FILE, 'utf-8')
        if (!data.trim()) return {}
        const parsed = JSON.parse(data)
        return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {}
    } catch (err) {
        if (err.code === 'ENOENT') return {}
        throw err
    }
}

const writeUsers = async (users) => {
    await fs.writeFile(DATA_FILE, JSON.stringify(users, null, 2))
}

const getNextId = (users) => {
    const ids = Object.keys(users).map(Number)
    if (ids.length === 0) return 1
    return Math.max(...ids) + 1
}

// POST /user
app.post('/user', async (req, res) => {
    try {
        const { name, age, email } = req.body
        if (!name || !email) {
            return res.status(400).json({ message: 'name and email are required' })
        }

        const users = await readUsers()

        const emailExists = Object.values(users).some((u) => u.email === email)
        if (emailExists) {
            return res.status(409).json({ message: 'Email already exists' })
        }

        const id = getNextId(users)
        const newUser = { id, name, age, email }
        users[id] = newUser

        await writeUsers(users)
        return res.status(201).json({ message: 'User added successfully', data: newUser })
    } catch (err) {
        return res.status(500).json({ message: 'Something went wrong', error: err.message })
    }
})

// GET /user/filter — must come before GET /user/:id
app.get('/user/filter', async (req, res) => {
    try {
        const { minAge } = req.query
        if (minAge === undefined) {
            return res.status(400).json({ message: 'minAge query parameter is required' })
        }
        const min = Number(minAge)
        if (Number.isNaN(min)) {
            return res.status(400).json({ message: 'minAge must be a number' })
        }

        const users = await readUsers()
        const filtered = Object.values(users).filter((u) => Number(u.age) >= min)

        return res.status(200).json({ message: 'Done', data: filtered })
    } catch (err) {
        return res.status(500).json({ message: 'Something went wrong', error: err.message })
    }
})

// GET /user/getByName — must come before GET /user/:id
app.get('/user/getByName', async (req, res) => {
    try {
        const { name } = req.query
        if (!name) {
            return res.status(400).json({ message: 'name query parameter is required' })
        }

        const users = await readUsers()
        const matches = Object.values(users).filter(
            (u) => u.name.toLowerCase() === name.toLowerCase()
        )

        if (matches.length === 0) {
            return res.status(404).json({ message: 'No user found with that name' })
        }

        return res.status(200).json({ message: 'Done', data: matches })
    } catch (err) {
        return res.status(500).json({ message: 'Something went wrong', error: err.message })
    }
})

// GET /user — get all users
app.get('/user', async (req, res) => {
    try {
        const users = await readUsers()
        return res.status(200).json({ message: 'Done', data: Object.values(users) })
    } catch (err) {
        return res.status(500).json({ message: 'Something went wrong', error: err.message })
    }
})

// GET /user/:id — must come AFTER filter and getByName
app.get('/user/:id', async (req, res) => {
    try {
        const { id } = req.params
        const users = await readUsers()
        const user = users[id]

        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }

        return res.status(200).json({ message: 'Done', data: user })
    } catch (err) {
        return res.status(500).json({ message: 'Something went wrong', error: err.message })
    }
})

// PATCH /user/:id
app.patch('/user/:id', async (req, res) => {
    try {
        const { id } = req.params
        const { name, age, email } = req.body

        const users = await readUsers()
        const user = users[id]

        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }

        if (email) {
            const emailTaken = Object.values(users).some(
                (u) => u.email === email && String(u.id) !== String(id)
            )
            if (emailTaken) {
                return res.status(409).json({ message: 'Email already exists' })
            }
            user.email = email
        }

        if (name) user.name = name
        if (age !== undefined) user.age = age

        users[id] = user
        await writeUsers(users)

        return res.status(200).json({ message: 'User updated successfully', data: user })
    } catch (err) {
        return res.status(500).json({ message: 'Something went wrong', error: err.message })
    }
})

// DELETE /user{/:id} — Express 5 optional-param syntax
app.delete('/user{/:id}', async (req, res) => {
    try {
        const id = req.params.id ?? req.body.id

        if (!id) {
            return res.status(400).json({ message: 'User id is required (in params or body)' })
        }

        const users = await readUsers()

        if (!users[id]) {
            return res.status(404).json({ message: 'User not found' })
        }

        delete users[id]
        await writeUsers(users)

        return res.status(200).json({ message: 'User deleted successfully' })
    } catch (err) {
        return res.status(500).json({ message: 'Something went wrong', error: err.message })
    }
})

app.listen(port, () => {
    console.log(`Server is running on port ${port}`)
})