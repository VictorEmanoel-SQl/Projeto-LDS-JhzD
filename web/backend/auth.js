function exigirLogin(req, res, next) {
    if (!req.session || !req.session.usuario) {
        return res.status(401).json({
            success: false,
            message: 'Você precisa estar logado para realizar esta ação.'
        });
    }
    return next();
}

function exigirOrganizador(req, res, next) {
    if (!req.session || !req.session.usuario) {
        return res.status(401).json({
            success: false,
            message: 'Você precisa estar logado.'
        });
    }

    if (req.session.usuario.tipo !== 'organizador' && req.session.usuario.tipo !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'Acesso permitido apenas para organizadores ou administradores.'
        });
    }

    return next();
}

function exigirAdmin(req, res, next) {
    if (!req.session || !req.session.usuario) {
        return res.status(401).json({
            success: false,
            message: 'Você precisa estar logado.'
        });
    }

    if (req.session.usuario.tipo !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'Acesso permitido apenas para administradores.'
        });
    }

    return next();
}

module.exports = { exigirLogin, exigirOrganizador, exigirAdmin };